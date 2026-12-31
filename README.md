# Ustozly

**Live demo:** https://ustozly-teal.vercel.app (press "Demoni sinab ko'rish", no sign-up needed)

A web app for tutors and small learning centers: groups, attendance, homework, monthly payments and AI-written weekly reports for parents.

`Django` · `Django REST Framework` · `JWT` · `Google Gemini` · `Vanilla JS`

## Features

- Attendance by tapping desks in a classroom view, for today or past days
- Homework for the whole group or one student, with done / not done checks
- Debt counted month by month, first month prorated by join date
- Payment history with undo
- Weekly parent report written by Gemini (student names and phones are never sent to the AI)
- Sign up, login by email, password reset by email, rate limiting
- Uzbek and Russian, dark and light theme, mobile friendly
- Demo mode: try it with sample data without signing up

## Run locally

```bash
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
python manage.py migrate
python manage.py runserver
```

Put your `GEMINI_API_KEY` in `.env`. API docs: `/api/docs/`.

## Tests

Run `python manage.py test classroom`. The tests cover first-month pricing, payments and debt that cannot go below zero.
