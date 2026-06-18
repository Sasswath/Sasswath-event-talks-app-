# BigQuery Release Pulse

A premium, high-fidelity developer dashboard to monitor Google Cloud BigQuery release notes, with built-in Twitter (X) draft integration. 

Rather than displaying daily aggregated logs as a single chunk, **BigQuery Release Pulse** parses the Atom feed XML and splits content by category tags, allowing you to select and tweet about specific updates individually.

---

## 🌟 Features

*   **Granular Release Note Extraction**: Extracts individual updates from GCP Atom feed entries by parsing `<h3>` HTML headers.
*   **Developer Dashboard Theme**: Responsive interface featuring HSL-based dark mode, neon borders, and glassmorphic filters.
*   **Search & Tag Filters**: Quick-filter by category (Feature, Deprecation, Changed, Fixed, General) with dynamically updated counts, plus text-based search.
*   **Floating Action Bar**: Displays selected items and triggers actions dynamically.
*   **Live Tweet Composer & Mockup**: Draft tweets with a real-time character tracker (280-character limit), circular SVG progress wheel, and a live X/Twitter feed mockup preview.
*   **Sync Caching**: Cache release notes for 5 minutes in memory to prevent rate limits and ensure fast page loads, with a force-refresh trigger.

---

## 📁 Project Structure

```
├── app.py                  # Flask backend server & XML feed parser
├── templates/
│   └── index.html          # Main HTML5 layout & modal structure
├── static/
│   ├── css/
│   │   └── style.css       # Layout styles, animations, & themes
│   └── js/
│   │   └── main.js         # State machine, DOM controllers, & X share intents
├── .gitignore              # Files ignored from Git version control
└── README.md               # Project documentation
```

---

## 🛠️ Tech Stack

*   **Backend**: Python 3.x, Flask, Requests, XML ElementTree (standard library)
*   **Frontend**: Vanilla HTML5, Vanilla CSS3 (Custom Variables, Flexbox/Grid, Keyframe Animations), Vanilla ES6 JavaScript (Fetch API, Web Intents, Clipboard API)

---

## 🚀 Getting Started

### Prerequisites

Ensure you have Python 3.x and `pip` installed:

```bash
python --version
```

### Installation

1. Clone or download the repository to your local machine:
   ```bash
   git clone https://github.com/Sasswath/Sasswath-event-talks-app-.git
   cd Sasswath-event-talks-app-
   ```

2. Install the backend dependencies:
   ```bash
   pip install flask requests
   ```

### Running the Application

1. Run the Flask development server:
   ```bash
   python app.py
   ```

2. Open your web browser and navigate to:
   ```
   http://127.0.0.1:5000
   ```

---

## 📝 Usage Guide

1.  **Monitor Feed**: View release logs updated live from the official GCP feed. Use the **Refresh** button to pull the latest changes instantly.
2.  **Filter/Search**: Type keywords into the search bar or click on categories in the sidebar to narrow down updates.
3.  **Draft a Post**: 
    *   Click on any release card (or the **Compose Post** button on the card) to select it.
    *   Click **Tweet This** on the floating action toolbar that appears.
    *   Customize your text in the composer. Watch the **Character Counter** and **Live Mockup** update in real time.
    *   Click **Post to X** to open a pre-filled draft in X (Twitter), or click **Copy Text** to copy it to your clipboard.
