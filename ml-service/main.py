from fastapi import FastAPI, File, UploadFile, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image
import io
import numpy as np
from typing import List, Optional
import uvicorn
import os

app = FastAPI(
    title="Tripee ML Service",
    description="Image embedding generation + text-based visual search for Tripee artifact recognition",
    version="2.0.0"
)

backend_origins = (
    os.getenv("BACKEND_URLS")
    or os.getenv("BACKEND_URL")
    or "*"
)
allow_origins = [o.strip() for o in backend_origins.split(",") if o.strip()] if backend_origins != "*" else ["*"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allow_origins,
    allow_credentials=False if allow_origins == ["*"] else True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── CLIP model loading (lazy: load on first request) ──

_clip_model = None
_clip_preprocess = None
_clip_tokenize = None
_device = "cpu"
_model_name = "clip-vit-l-14 (mock)"
_clip_module = None
_torch_module = None
_model_init_attempted = False

def _ensure_clip_model_loaded() -> bool:
    global _clip_model, _clip_preprocess, _clip_tokenize
    global _device, _model_name, _clip_module, _torch_module, _model_init_attempted

    if _clip_model is not None:
        return True
    if _model_init_attempted:
        return False

    _model_init_attempted = True

    try:
        import torch
        import clip as clip_module

        _torch_module = torch
        _clip_module = clip_module
        _device = "cuda" if torch.cuda.is_available() else "cpu"
        _clip_model, _clip_preprocess = clip_module.load("ViT-L/14", device=_device)
        _clip_tokenize = clip_module.tokenize
        _model_name = "clip-vit-l-14"
        print(f"✅ CLIP model loaded lazily on {_device}")
        return True
    except ImportError:
        print("⚠️  torch/clip not installed — running in mock embedding mode")
        return False
    except Exception as e:
        print(f"⚠️  CLIP load failed ({e}) — running in mock embedding mode")
        return False


def _embed_image_real(image: Image.Image) -> np.ndarray:
    """Generate embedding using real CLIP model."""
    if _clip_model is None and not _ensure_clip_model_loaded():
        raise RuntimeError("CLIP model unavailable")
    torch = _torch_module
    img_input = _clip_preprocess(image).unsqueeze(0).to(_device)
    with torch.no_grad():
        features = _clip_model.encode_image(img_input)
        features /= features.norm(dim=-1, keepdim=True)
    return features.cpu().numpy().flatten()


def _embed_text_real(text: str) -> np.ndarray:
    """Generate text embedding using real CLIP model."""
    if _clip_model is None and not _ensure_clip_model_loaded():
        raise RuntimeError("CLIP model unavailable")
    torch = _torch_module
    tokens = _clip_tokenize([text]).to(_device)
    with torch.no_grad():
        features = _clip_model.encode_text(tokens)
        features /= features.norm(dim=-1, keepdim=True)
    return features.cpu().numpy().flatten()


def _embed_image_mock(image: Image.Image, contents: bytes) -> np.ndarray:
    """Mock embedding for dev (deterministic based on image hash)."""
    np.random.seed(hash(contents) % (2**32))
    return np.random.randn(512)


def _embed_text_mock(text: str) -> np.ndarray:
    """Mock text embedding for dev."""
    np.random.seed(hash(text) % (2**32))
    return np.random.randn(512)


# ── Endpoints ──────────────────────────────────────────────────────────────────

@app.get("/")
def root():
    return {
        "service": "Tripee ML Service",
        "version": "2.0.0",
        "status": "running",
        "model": _model_name,
        "device": _device,
        "endpoints": {
            "embed": "/embed",
            "embed_text": "/embed-text",
            "batch_embed": "/batch-embed",
            "compare": "/compare",
            "hybrid_search": "/hybrid-search",
            "health": "/health",
        },
    }


@app.get("/health")
def health_check():
    real_model_ready = _clip_model is not None
    return {
        "status": "ok",
        "model": _model_name,
        "device": _device,
        "real_model": real_model_ready,
    }


@app.post("/embed")
async def generate_embedding(file: UploadFile = File(...)):
    """Generate embedding vector for a single image."""
    try:
        contents = await file.read()
        image = Image.open(io.BytesIO(contents)).convert("RGB")

        if image.size[0] < 50 or image.size[1] < 50:
            raise HTTPException(status_code=400, detail="Image too small")

        if _clip_model is not None or _ensure_clip_model_loaded():
            vector = _embed_image_real(image).tolist()
        else:
            vector = _embed_image_mock(image, contents).tolist()

        confidence = 0.85 + np.random.rand() * 0.10

        return {
            "vector": vector,
            "confidence": float(confidence),
            "dimensions": len(vector),
            "model": _model_name,
        }

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Embedding generation failed: {str(e)}")


@app.post("/embed-text")
async def generate_text_embedding(text: str = Query(..., min_length=1, max_length=500)):
    """Generate a CLIP text embedding for semantic search against image vectors."""
    try:
        if _clip_model is not None or _ensure_clip_model_loaded():
            vector = _embed_text_real(text).tolist()
        else:
            vector = _embed_text_mock(text).tolist()

        return {
            "vector": vector,
            "dimensions": len(vector),
            "model": _model_name,
            "text": text,
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Text embedding failed: {str(e)}")


@app.post("/batch-embed")
async def batch_generate_embeddings(files: List[UploadFile] = File(...)):
    """Generate embeddings for multiple images (max 10)."""
    if len(files) > 10:
        raise HTTPException(status_code=400, detail="Maximum 10 images per batch")

    results = []

    for file in files:
        try:
            contents = await file.read()
            image = Image.open(io.BytesIO(contents)).convert("RGB")

            if _clip_model is not None or _ensure_clip_model_loaded():
                vector = _embed_image_real(image).tolist()
            else:
                vector = _embed_image_mock(image, contents).tolist()

            confidence = 0.85 + np.random.rand() * 0.10

            results.append({
                "filename": file.filename,
                "vector": vector,
                "confidence": float(confidence),
                "dimensions": len(vector),
                "success": True,
            })
        except Exception as e:
            results.append({
                "filename": file.filename,
                "success": False,
                "error": str(e),
            })

    return {"results": results}


@app.post("/compare")
async def compare_images(
    image1: UploadFile = File(...),
    image2: UploadFile = File(...),
):
    """Compare similarity between two images using cosine similarity."""
    try:
        contents1 = await image1.read()
        contents2 = await image2.read()

        img1 = Image.open(io.BytesIO(contents1)).convert("RGB")
        img2 = Image.open(io.BytesIO(contents2)).convert("RGB")

        if _clip_model is not None or _ensure_clip_model_loaded():
            vec1 = _embed_image_real(img1)
            vec2 = _embed_image_real(img2)
        else:
            vec1 = _embed_image_mock(img1, contents1)
            vec2 = _embed_image_mock(img2, contents2)

        similarity = float(np.dot(vec1, vec2) / (np.linalg.norm(vec1) * np.linalg.norm(vec2)))

        return {
            "similarity": similarity,
            "image1": image1.filename,
            "image2": image2.filename,
            "model": _model_name,
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Comparison failed: {str(e)}")


@app.post("/hybrid-search")
async def hybrid_search(
    file: Optional[UploadFile] = File(None),
    text: Optional[str] = Query(None),
    image_weight: float = Query(0.6, ge=0.0, le=1.0),
):
    """
    Hybrid search: combine image embedding + text embedding.

    Returns a combined query vector for cosine similarity search.
    - image only  → pure visual search
    - text only   → pure semantic text search
    - both        → weighted combination (image_weight for image, 1-image_weight for text)
    """
    image_vec = None
    text_vec = None

    if file:
        contents = await file.read()
        image = Image.open(io.BytesIO(contents)).convert("RGB")
        if _clip_model is not None or _ensure_clip_model_loaded():
            image_vec = _embed_image_real(image)
        else:
            image_vec = _embed_image_mock(image, contents)

    if text:
        if _clip_model is not None or _ensure_clip_model_loaded():
            text_vec = _embed_text_real(text)
        else:
            text_vec = _embed_text_mock(text)

    if image_vec is None and text_vec is None:
        raise HTTPException(status_code=400, detail="Provide at least an image file or text query")

    # Combine vectors
    if image_vec is not None and text_vec is not None:
        combined = image_weight * image_vec + (1 - image_weight) * text_vec
        combined = combined / np.linalg.norm(combined)
        mode = "hybrid"
    elif image_vec is not None:
        combined = image_vec
        mode = "visual"
    else:
        combined = text_vec
        mode = "semantic"

    return {
        "vector": combined.tolist(),
        "dimensions": len(combined),
        "mode": mode,
        "image_weight": image_weight if mode == "hybrid" else None,
        "model": _model_name,
    }


@app.post("/images/search")
async def images_search_alias(file: UploadFile = File(...)):
    """Alias endpoint for backend integrations expecting /images/search."""
    return await generate_embedding(file)


# ── Entry point ────────────────────────────────────────────────────────────────

if __name__ == "__main__":
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=int(os.getenv("PORT", os.getenv("ML_PORT", "7860"))),
        reload=False,
        log_level="info",
    )
