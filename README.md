# GOTHAM PROTOCOL — Daily Progress Tracker

A batman-themed, hacker-aesthetic full stack progress tracking web app built with Flask + SQLite + Vanilla JS.

---

## Features

- **Star-based task system** — assign 1–5 stars per task based on priority
- **Daily mission board** — check off tasks as you complete them
- **Live score ring** — animated circular progress ring showing today's performance
- **Day verdicts** — Perfect / Great / Good / Average / Below Standard
- **30-day performance graph** — bar chart coloured by performance level
- **Monthly calendar** — colour-coded calendar showing each day's score
- **Monthly stats** — count of perfect/great/good/average/below days + best streak
- **Batman quotes** — rotating motivational quotes in the header
- **Date navigation** — browse any past day's missions

---

## Folder Structure

```
gotham/
├── app.py                 ← Flask backend
├── requirements.txt
├── Procfile               ← For Render deployment
├── templates/
│   └── index.html
└── static/
    ├── css/
    │   └── style.css
    └── js/
        └── app.js
```

---

## Run Locally

```bash
cd gotham
python -m venv venv
source venv/bin/activate      # Windows: venv\Scripts\activate
pip install -r requirements.txt
python app.py
```

Open: http://localhost:5000

---

## Deploy to Render (Free)

1. Push to GitHub
2. Go to render.com → New Web Service → Connect repo
3. Build command: `pip install -r requirements.txt`
4. Start command: `gunicorn app:app`
5. Click Deploy — live in ~2 minutes

---

## API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/tasks/<date>` | Get tasks for a date (YYYY-MM-DD) |
| POST | `/api/tasks` | Create task `{title, priority, date}` |
| PATCH | `/api/tasks/<id>/toggle` | Toggle done/undone |
| DELETE | `/api/tasks/<id>` | Delete task |
| GET | `/api/day/<date>` | Star summary for a date |
| GET | `/api/graph` | Last 30 days data for graph |
| GET | `/api/calendar/<year>/<month>` | All days in a month |
| GET | `/api/stats/<year>/<month>` | Monthly performance stats |
