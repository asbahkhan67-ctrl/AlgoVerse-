# AlgoVerse

**AlgoVerse** is an interactive sorting algorithm visualizer and performance lab. Instead of only reading code or Big-O formulas on paper, you can step through how sorting algorithms actually move data, split arrays, build trees, and compare against each other in real time—using built-in examples, your own lists, uploaded spreadsheets, or large benchmarks up to 100,000 items.

---

## What You Can Do in AlgoVerse

- **Quick Sort Visualizer (`/simulator/quicksort`)**  
  Watch how Quick Sort picks a pivot and partitions an array step by step using **Hoare** or **Lomuto** partitioning. See the live **Split Tree** alongside array tiles or matte bars, test **Best Case**, **Average Case**, and **Worst-Case Scenario** inputs, and hit **Shuffle** to see how randomization avoids slow $O(n^2)$ behavior.

- **Binary Heap Sort Studio (`/simulator/heapsort`)**  
  Follow Heap Sort through **Phase 1 (`Build Heap`)** and **Phase 2 (`Extract & Sort`)** inside a synchronized complete binary tree and 1-indexed array view. You can also insert new keys live to watch bubble-up (`HEAP-INSERT`) in action and explore large 31-node and 47-node heaps cleanly.

- **Algorithm Race Arena (`/arena`)**  
  Race any two sorting algorithms (**Quick Sort**, **Binary Heap Sort**, **Merge Sort**, or **Insertion Sort**) side by side on the exact same dataset. Compare total steps, comparisons, swaps, and microsecond compute timing live—then scroll down to run a **1k -> 100k Big-Data Server Benchmark** and zoom in on the fast $O(n \log n)$ curves.

- **Custom Inputs, File Uploads & Saved History**  
  Paste your own numbers or words, upload `.csv`, `.tsv`, `.json`, `.txt`, or `.xlsx` files, and create an account to save datasets and reload past simulation runs in SQLite (or keep using the visualizers locally even if the backend is offline).

---

## Tools & Tech Used

Here is what powers AlgoVerse, explained in simple terms:

### Frontend (Visualizers & 3D Scenes)
| Tool | What it does |
|---|---|
| **Next.js 16 & React 19** | Powers the web app pages, routing, and fast client/server rendering. |
| **TypeScript 5** | Adds strict type checking so sorting steps, trees, and API calls stay bug-free. |
| **Tailwind CSS 4** | Styles the dark matte workspace, cards, controls, and responsive layout. |
| **Three.js (`@react-three/fiber` & `@react-three/drei`)** | Renders the interactive 3D hero canopy, time hourglass, and 3D cube visuals on the landing page. |
| **Framer Motion & GSAP** | Animates smooth tile swaps, split-tree transitions, and UI interactions. |
| **Recharts** | Draws the scaling and 1k -> 100k benchmark line charts. |
| **Zustand & Lucide React** | Manages lightweight client session state (`useAuthStore`) and clean UI icons. |

### Backend & Storage
| Tool | What it does |
|---|---|
| **Python 3.12+ & FastAPI** | Runs the REST API for accounts, saved datasets, run history, file parsing, and 100k benchmarks. |
| **Uvicorn** | Lightweight ASGI server that runs the FastAPI backend locally. |
| **SQLite (`sqlite3`)** | Built-in file database (`backend/algoverse.db`, auto-created locally) storing users, datasets, and saved runs without needing external DB setup. |
| **Pydantic** | Validates incoming API requests and JSON responses cleanly. |
| **OpenPyXL & `python-multipart`** | Handles uploaded Excel (`.xlsx`) workbooks and multipart file uploads (`.csv`, `.tsv`, `.json`, `.txt`). |

### Testing & Quality Checks
| Tool | What it does |
|---|---|
| **Vitest** | Tests the TypeScript sorting trace engines (Quick Sort, Heap Sort, Merge Sort, Insertion Sort). |
| **Pytest & HTTPX** | Tests FastAPI endpoints, authentication, file upload parsing, ownership rules, and benchmarks. |
| **ESLint & `tsc`** | Checks code style and TypeScript types before building. |

---

## How to Run Locally

### Prerequisites
- **Node.js 20+** (includes `npm`)
- **Python 3.10+** (**Python 3.12** recommended)

### Option 1: One-Click Quick Start (Windows)

1. **Clone the repository:**
   ```powershell
   git clone https://github.com/asbahkhan67-ctrl/AlgoVerse-.git
   ```

2. **Double-click `Start-AlgoVerse.bat`** in the project root folder.  
   On the first run it automatically creates `backend\.venv`, installs Python & frontend (`frontend\node_modules`) dependencies, starts **FastAPI** (`http://localhost:8000`) and **Next.js** (`http://localhost:3000`), and opens **[http://localhost:3000](http://localhost:3000)** in your browser automatically. Keep the launcher window open while using the app, and press `Ctrl+C` (or close it) to stop both servers cleanly.

   *(PowerShell users can also run `.\start-algoverse.ps1` or `.\start-algoverse.ps1 -OpenBrowser` directly from the project root.)*

---

### Option 2: Manual Setup (Windows / macOS / Linux)

#### 1. Start the Backend (`http://localhost:8000`)
```powershell
cd backend
python -m venv .venv
```

Activate the virtual environment:
- **Windows (PowerShell):** `.\.venv\Scripts\Activate.ps1`
- **macOS / Linux:** `source .venv/bin/activate`

Install dependencies and start FastAPI:
```powershell
pip install -r requirements.txt
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```
*(Interactive API docs are available at `http://localhost:8000/docs` while running.)*

#### 2. Start the Frontend (`http://localhost:3000`)
Open a second terminal from the repository root:
```powershell
cd frontend
npm install
npm run dev
```
Then open **[http://localhost:3000](http://localhost:3000)** in your browser.

---

## Running Tests

- **Backend tests** (inside `backend/` with `.venv` active):
  ```powershell
  pytest -v
  ```
- **Frontend tests, typecheck & lint** (inside `frontend/`):
  ```powershell
  npm run test
  npx tsc --noEmit
  npm run lint
  ```

---

## Optional Environment Variables

Everything works out of the box with defaults, but you can override:
- `NEXT_PUBLIC_API_URL` (frontend) — Backend URL used by the web app (defaults to `http://localhost:8000`).
- `ALGOVERSE_SECRET_KEY` (backend) — Custom secret key used to sign user session bearer tokens in production.

---

## Project Structure

```text
AlgoVerse-/
├── frontend/            # Next.js 16 web app, 3D scenes, and TypeScript sorting engines
├── backend/             # FastAPI API, SQLite database layer, file parsers, and Pytest suite
├── Start-AlgoVerse.bat  # One-click Windows launcher (auto-setup, starts servers, opens browser)
├── start-algoverse.ps1  # PowerShell launcher for both frontend and backend
└── 21st-dev-pulls/      # Archived UI component reference pulls and queue notes
```
