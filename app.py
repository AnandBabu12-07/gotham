from flask import Flask, render_template, request, jsonify
from flask_sqlalchemy import SQLAlchemy
from datetime import datetime, date
import os

app = Flask(__name__)
app.config['SQLALCHEMY_DATABASE_URI'] = os.environ.get('DATABASE_URL', 'sqlite:///gotham.db')
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
db = SQLAlchemy(app)

# ── Models ────────────────────────────────────────────────────────────────────

class Task(db.Model):
    id         = db.Column(db.Integer, primary_key=True)
    title      = db.Column(db.String(300), nullable=False)
    priority   = db.Column(db.Integer, default=1)   # stars value 1-5
    done       = db.Column(db.Boolean, default=False)
    date       = db.Column(db.String(10), nullable=False)  # YYYY-MM-DD
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id':       self.id,
            'title':    self.title,
            'priority': self.priority,
            'done':     self.done,
            'date':     self.date,
        }

# ── Routes ────────────────────────────────────────────────────────────────────

@app.route('/')
def index():
    return render_template('index.html')

# Tasks for a specific date
@app.route('/api/tasks/<date_str>', methods=['GET'])
def get_tasks(date_str):
    tasks = Task.query.filter_by(date=date_str).order_by(Task.priority.desc(), Task.created_at).all()
    return jsonify([t.to_dict() for t in tasks])

@app.route('/api/tasks', methods=['POST'])
def create_task():
    d = request.get_json()
    if not d or not d.get('title','').strip():
        return jsonify({'error': 'Title required'}), 400
    task = Task(
        title    = d['title'].strip(),
        priority = int(d.get('priority', 1)),
        date     = d.get('date', str(date.today()))
    )
    db.session.add(task)
    db.session.commit()
    return jsonify(task.to_dict()), 201

@app.route('/api/tasks/<int:tid>/toggle', methods=['PATCH'])
def toggle_task(tid):
    task = Task.query.get_or_404(tid)
    task.done = not task.done
    db.session.commit()
    return jsonify(task.to_dict())

@app.route('/api/tasks/<int:tid>', methods=['DELETE'])
def delete_task(tid):
    task = Task.query.get_or_404(tid)
    db.session.delete(task)
    db.session.commit()
    return jsonify({'ok': True})

# Day summary: stars earned vs possible
@app.route('/api/day/<date_str>', methods=['GET'])
def day_summary(date_str):
    tasks    = Task.query.filter_by(date=date_str).all()
    earned   = sum(t.priority for t in tasks if t.done)
    possible = sum(t.priority for t in tasks)
    return jsonify({'date': date_str, 'earned': earned, 'possible': possible, 'tasks': len(tasks)})

# Calendar: all days in a month that have data
@app.route('/api/calendar/<int:year>/<int:month>', methods=['GET'])
def calendar_data(year, month):
    prefix = f"{year}-{str(month).zfill(2)}"
    tasks  = Task.query.filter(Task.date.like(f"{prefix}-%")).all()
    by_day = {}
    for t in tasks:
        d = t.date
        if d not in by_day:
            by_day[d] = {'earned': 0, 'possible': 0}
        by_day[d]['possible'] += t.priority
        if t.done:
            by_day[d]['earned'] += t.priority
    return jsonify(by_day)

# Graph: last 30 days
@app.route('/api/graph', methods=['GET'])
def graph_data():
    from datetime import timedelta
    today  = date.today()
    days   = [(today - timedelta(days=i)) for i in range(29, -1, -1)]
    result = []
    for d in days:
        ds    = str(d)
        tasks = Task.query.filter_by(date=ds).all()
        earned   = sum(t.priority for t in tasks if t.done)
        possible = sum(t.priority for t in tasks)
        result.append({'date': ds, 'earned': earned, 'possible': possible})
    return jsonify(result)

# Monthly stats breakdown
@app.route('/api/stats/<int:year>/<int:month>', methods=['GET'])
def monthly_stats(year, month):
    prefix = f"{year}-{str(month).zfill(2)}"
    tasks  = Task.query.filter(Task.date.like(f"{prefix}-%")).all()
    by_day = {}
    for t in tasks:
        d = t.date
        if d not in by_day:
            by_day[d] = {'earned': 0, 'possible': 0}
        by_day[d]['possible'] += t.priority
        if t.done:
            by_day[d]['earned'] += t.priority

    buckets = {'perfect': 0, 'great': 0, 'good': 0, 'average': 0, 'below': 0}
    streak  = 0
    best_streak = 0
    total_stars = 0

    for d in sorted(by_day.keys()):
        info    = by_day[d]
        earned  = info['earned']
        possible= info['possible']
        total_stars += earned
        pct     = (earned / possible * 100) if possible else 0
        if pct == 100:
            buckets['perfect'] += 1
            streak += 1
        elif pct >= 80:
            buckets['great'] += 1
            streak += 1
        elif pct >= 60:
            buckets['good'] += 1
            streak = 0
        elif pct >= 40:
            buckets['average'] += 1
            streak = 0
        else:
            buckets['below'] += 1
            streak = 0
        best_streak = max(best_streak, streak)

    return jsonify({
        'buckets':      buckets,
        'best_streak':  best_streak,
        'active_days':  len(by_day),
        'total_stars':  total_stars,
    })

with app.app_context():
    db.create_all()

if __name__ == '__main__':
    app.run(debug=True)
