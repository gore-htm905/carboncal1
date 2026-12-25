
# 🌱 EcoTrack – Carbon Footprint Calculator

EcoTrack is an interactive sustainability-focused web application that helps individuals calculate, understand, and reduce their carbon footprint through personalized insights and daily eco-friendly challenges.

## 🌐 Live Demo

[Visit EcoTrack](https://spiffy-meringue-b844e9.netlify.app/)

## ✨ Features

- Carbon footprint calculator
- Transportation, electricity and waste assessments
- Personalized carbon reduction recommendations
- Interactive charts and analytics
- Conservation Index and Eco Grade
- Daily sustainability challenges
- Streak and progress tracking
- Assessment history
- Eco-friendly habit planner
- Location and distance calculator
- User registration and authentication
- Feedback submission and admin management
- Responsive user interface

## 🛠️ Technology Stack

| Category | Technologies |
|---|---|
| Frontend | HTML5, CSS3, Vanilla JavaScript |
| Backend | Supabase |
| Database | PostgreSQL |
| Authentication | Supabase Auth |
| Data Visualization | Chart.js |
| Hosting | Netlify |
| Serverless Functions | Netlify Functions |
| Version Control | Git and GitHub |

## 🏗️ System Architecture

```mermaid
flowchart TD
    A[User] --> B[Frontend - HTML CSS JavaScript]
    B --> C[Netlify Hosting]
    B --> D[Supabase Authentication]
    B --> E[Supabase PostgreSQL Database]
    B --> F[Carbon Footprint Calculation]
    F --> G[Chart.js Visualization]
    E --> H[History and Daily Streaks]
    C --> I[Netlify Functions]
    I --> E
```

## 🔐 Security and Privacy

- Supabase Authentication
- PostgreSQL Row-Level Security
- Role-based administrative access
- Input validation
- Cross-site scripting protections
- Content Security Policy
- HTTPS and secure authentication forms
- Privacy Policy and Terms of Use

## 🚀 Run Locally

### 1. Clone the repository

```bash
git clone https://github.com/gore-htm905/carboncal1.git
cd carboncal1
```

### 2. Build the project

```bash
node build.js
```

### 3. Start the local server

```bash
python -m http.server 8000 --directory dist
```

### 4. Open the application

Visit `http://localhost:8000/` in your browser.

## 🎯 Project Objective

The objective of EcoTrack is to promote environmental awareness by helping users understand their carbon emissions, develop sustainable habits and track their progress over time.

## 👨‍💻 Developer

**Vedant Gore**

- B.Tech Electronics and Telecommunication Engineering
- Pimpri Chinchwad College of Engineering, Pune
- [GitHub](https://github.com/gore-htm905)

## 📌 Disclaimer

EcoTrack is an independent student academic project developed for educational purposes. Carbon footprint calculations are estimates and should not be considered certified environmental assessments.
