# ClipAI — Claude Code Context

## Was ist das Projekt?
ClipAI ist eine SaaS-Plattform für Streamer, Podcaster und Vlogger.
Nutzer laden lange Videos hoch → KI erkennt Highlight-Momente → schneidet 9:16 Clips → veröffentlicht auf TikTok, Instagram Reels und YouTube Shorts.

## Tech Stack

### Backend (`/backend`)
- **FastAPI** + Python 3.11 — REST API (Port 8000)
- **Celery** + Redis — Hintergrundverarbeitung (Video-Pipeline)
- **OpenAI Whisper API** — Transkription
- **Claude API** (`claude-sonnet-4-6`) — Highlight-Analyse
- **ffmpeg-python** — 9:16 Clip-Schnitt mit Blur-Hintergrund, SRT-Generierung
- **boto3** — S3/Cloudflare R2 für Video-Storage (noch nicht aktiviert)
- **In-Memory Job Store** (`store.py`) — MVP, muss durch PostgreSQL ersetzt werden

### Frontend (`/frontend`)
- **Next.js 14** App Router + TypeScript
- **Tailwind CSS** — Dark Theme, Violet-Akzente (`#7c3aed`)
- **react-dropzone** — Upload-Zone
- **Radix UI** + Lucide Icons

### Infra
- **Docker Compose** — redis, backend, worker, frontend
- Uploads: `/tmp/clipai/<job_id>/`

## Wichtige Dateien
| Datei | Funktion |
|---|---|
| `backend/main.py` | FastAPI App, CORS, Router-Einbindung |
| `backend/worker.py` | Celery App + `process_video` Task (Pipeline) |
| `backend/store.py` | In-Memory Job Store (ersetzen durch DB) |
| `backend/models/job.py` | Pydantic Models: VideoJob, Highlight, ClipResult |
| `backend/routers/upload.py` | POST /upload, GET /jobs/{id} |
| `backend/routers/publish.py` | POST /publish/{job_id} |
| `backend/services/transcribe.py` | OpenAI Whisper Transkription |
| `backend/services/analyze.py` | Claude Highlight-Analyse |
| `backend/services/clipper.py` | ffmpeg Clip-Schnitt |
| `backend/services/publisher.py` | YouTube/TikTok/Instagram Upload |
| `frontend/app/page.tsx` | Landing Page |
| `frontend/app/jobs/[jobId]/page.tsx` | Job Status Page (Polling) |
| `frontend/components/ClipCard.tsx` | Clip-Karte mit Publish-Button |
| `frontend/components/UploadZone.tsx` | Drag & Drop Upload |

## Offene Aufgaben (Roadmap)
1. **PostgreSQL** — `store.py` durch SQLAlchemy + Postgres ersetzen
2. **User Auth** — NextAuth.js + JWT
3. **OAuth** — TikTok/Instagram/YouTube Account-Verbindung
4. **Stripe** — Billing

## Lokale Entwicklung
```bash
# Alle Services starten
docker-compose up --build

# Nur Backend
cd backend && uvicorn main:app --reload --port 8000

# Nur Frontend
cd frontend && npm run dev
```

## Umgebungsvariablen
Siehe `backend/.env.example`. Kopieren nach `backend/.env` und ausfüllen:
- `ANTHROPIC_API_KEY` — für Highlight-Analyse
- `OPENAI_API_KEY` — für Whisper Transkription
- `REDIS_URL` — Standard: `redis://localhost:6379/0`

## Stil-Regeln
- Kein TypeScript `any` im Frontend
- Pydantic-Models für alle API-Requests/Responses
- Keine direkte In-Memory-Store-Nutzung in neuen Features — warten bis DB da ist
