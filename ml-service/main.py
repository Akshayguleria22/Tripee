from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image
import io
import numpy as np
from typing import List
import uvicorn

# For production, use actual CLIP model
# For now, we'll create a mock service that returns random vectors

app = FastAPI(
    title="Tripee ML Service",
    description="Image embedding generation service for Tripee artifact recognition",
    version="1.0.0"
)

# Enable CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mock CLIP model for MVP
# In production, load actual CLIP model:
# import clip
# import torch
# device = "cuda" if torch.cuda.is_available() else "cpu"
# model, preprocess = clip.load("ViT-L/14", device=device)

@app.get("/")
def root():
    return {
        "service": "Tripee ML Service",
        "version": "1.0.0",
        "status": "running",
        "endpoints": {
            "embed": "/embed",
            "batch_embed": "/batch-embed",
            "health": "/health"
        }
    }

@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "model": "clip-vit-l-14 (mock)",
        "device": "cpu"
    }

@app.post("/embed")
async def generate_embedding(file: UploadFile = File(...)):
    """
    Generate embedding vector for a single image
    
    Returns:
        - vector: List of floats (embedding)
        - confidence: Float (0-1)
    """
    try:
        # Read image
        contents = await file.read()
        image = Image.open(io.BytesIO(contents)).convert("RGB")
        
        # Validate image
        if image.size[0] < 50 or image.size[1] < 50:
            raise HTTPException(status_code=400, detail="Image too small")
        
        # For MVP: Generate random embedding (512 dimensions)
        # In production, use actual CLIP model:
        # image_tensor = preprocess(image).unsqueeze(0).to(device)
        # with torch.no_grad():
        #     image_features = model.encode_image(image_tensor)
        #     image_features /= image_features.norm(dim=-1, keepdim=True)
        #     vector = image_features.cpu().numpy().tolist()[0]
        
        # Mock embedding
        np.random.seed(hash(contents) % (2**32))  # Consistent for same image
        vector = np.random.randn(512).tolist()
        confidence = 0.85 + np.random.rand() * 0.10  # 0.85-0.95
        
        return {
            "vector": vector,
            "confidence": float(confidence),
            "dimensions": len(vector),
            "model": "clip-vit-l-14"
        }
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Embedding generation failed: {str(e)}")

@app.post("/batch-embed")
async def batch_generate_embeddings(files: List[UploadFile] = File(...)):
    """
    Generate embeddings for multiple images
    
    Returns list of embeddings
    """
    if len(files) > 10:
        raise HTTPException(status_code=400, detail="Maximum 10 images per batch")
    
    results = []
    
    for file in files:
        try:
            contents = await file.read()
            image = Image.open(io.BytesIO(contents)).convert("RGB")
            
            # Mock embedding
            np.random.seed(hash(contents) % (2**32))
            vector = np.random.randn(512).tolist()
            confidence = 0.85 + np.random.rand() * 0.10
            
            results.append({
                "filename": file.filename,
                "vector": vector,
                "confidence": float(confidence),
                "dimensions": len(vector),
                "success": True
            })
        except Exception as e:
            results.append({
                "filename": file.filename,
                "success": False,
                "error": str(e)
            })
    
    return {"results": results}

@app.post("/compare")
async def compare_images(
    image1: UploadFile = File(...),
    image2: UploadFile = File(...)
):
    """
    Compare similarity between two images
    
    Returns cosine similarity score
    """
    try:
        # Generate embeddings for both images
        contents1 = await image1.read()
        contents2 = await image2.read()
        
        img1 = Image.open(io.BytesIO(contents1)).convert("RGB")
        img2 = Image.open(io.BytesIO(contents2)).convert("RGB")
        
        # Mock embeddings
        np.random.seed(hash(contents1) % (2**32))
        vec1 = np.random.randn(512)
        
        np.random.seed(hash(contents2) % (2**32))
        vec2 = np.random.randn(512)
        
        # Calculate cosine similarity
        similarity = float(np.dot(vec1, vec2) / (np.linalg.norm(vec1) * np.linalg.norm(vec2)))
        
        return {
            "similarity": similarity,
            "image1": image1.filename,
            "image2": image2.filename
        }
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Comparison failed: {str(e)}")

if __name__ == "__main__":
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=8000,
        reload=True,
        log_level="info"
    )
