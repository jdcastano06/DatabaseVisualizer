# DatabaseVisualizer

**DatabaseVisualizer** is a React-based application designed to visualize and interact with calendar data, enabling users to compare dates and fetch available construction site data from an API. The project provides an interactive calendar interface for selecting dates and viewing different types of construction data including images, point clouds, and 3D models.

## Features

- Interactive calendar for selecting and comparing dates from a construction database
- Fetches available dates dynamically from an API
- Highlights available dates, today's date, and the selected date
- Backend API for retrieving images, point clouds, and other construction data
- Interactive viewers for different data types (images, 3D models, point clouds)
- Responsive design with light and dark mode support

## Installation

### Prerequisites
- Python 3.8+
- Node.js (v16+)
- npm or yarn

### Backend Setup
1. Clone the repository:
   ```bash
   git clone https://github.com/jdcastano06/DatabaseVisualizer.git
   cd DatabaseVisualizer/GUI
   ```

2. Create a Python virtual environment:
   ```bash
   python -m venv venv
   source venv/bin/activate  # On Windows: venv\Scripts\activate
   ```

3. Install Python dependencies:
   ```bash
   pip install -r requirements.txt
   ```

4. Start the FastAPI backend:
   ```bash
   uvicorn main:app --reload
   ```
   The API will be available at http://localhost:8000

### Frontend Setup
1. Navigate to the React app directory:
   ```bash
   cd reactApp
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Start the development server:
   ```bash
   npm run dev
   ```

4. Open the application in your browser at http://localhost:5173

## API Endpoints

### Calendar Data
- `GET /get-dates` - Returns a list of available dates in the construction database

### File Access
- `GET /download` - Downloads image files with parameters:
  - `file_path`: Path to the file on the SFTP server

- `GET /download_pcd` - Downloads point cloud files with parameters:
  - `file_path`: Path to the point cloud file

### Thumbnail Data
- `GET /get-thumbnails` - Returns all thumbnails organized by room and date
- `GET /get-thumbnails-by-date` - Returns thumbnails for a specific date

## Usage

The application provides an interactive calendar interface where users can:
1. View available dates highlighted in the calendar
2. Select a date to view construction data from that specific day
3. Compare data between different dates
4. Access different types of visualizations (images, point clouds, 3D models)

## Technologies Used

### Frontend
- **React**: Frontend framework
- **TypeScript**: For type safety
- **Tailwind CSS**: For styling
- **date-fns**: For date manipulation
- **React Icons**: For icons
- **Three.js**: For 3D visualization

### Backend
- **FastAPI**: API framework
- **Paramiko**: For SFTP operations
- **Uvicorn**: ASGI server

## Development

### Running in Development Mode

To run the backend server in development mode:
```bash
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

To run the frontend in development mode:
```bash
cd reactApp
npm run dev
```

### Building for Production

```bash
cd reactApp
npm run build
```

## Contact

For any questions or feedback, please contact [jdcastano06](https://github.com/jdcastano06).