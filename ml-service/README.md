# Tripee ML Service (HuggingFace Spaces)

This FastAPI service powers image embeddings and visual search support for Tripee.

## Required Files for HuggingFace Space

- `main.py` — FastAPI app + endpoints
- `app.py` — Spaces entrypoint (port 7860)
- `requirements.txt` — Python dependencies

## Run Locally

```bash
pip install -r requirements.txt
python app.py
```

Health:

```bash
curl http://127.0.0.1:7860/health
```

## Environment Variables

- `PORT` (optional): defaults to `7860`
- `BACKEND_URL` or `BACKEND_URLS` for CORS allow-list

## Notes

- CLIP model loading is lazy (first request), reducing startup timeout risk on free tiers.
- `/images/search` is provided as an alias to `/embed` for integration compatibility.
