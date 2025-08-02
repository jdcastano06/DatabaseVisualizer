from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import paramiko
import os
from fastapi.responses import FileResponse
from fastapi import HTTPException
import logging
import stat
app = FastAPI()

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173",
                    "https://site.smartconstructionresearch.com"],  # Adjust this to match your frontend URL
    allow_credentials=True,
    allow_methods=["*"],  # Allow all HTTP methods
    allow_headers=["*"],  # Allow all headers
)

@app.get("/download")
async def download_file(file_path: str):
    sftp_host = "10.224.16.61"
    sftp_port = 50022
    username = ""
    password = ""
    base_directory = "/03_Data/Reality_capture_DB/A6_stern/A6_stern"

    path_segments = file_path.split("/")
    if len(path_segments) < 3:
        raise HTTPException(status_code=400, detail="Invalid file path format")

    date, file_type, filename = path_segments[0], path_segments[1].lower(), "/".join(path_segments[2:])
    if file_type == "images":
        file_type += "/processed"

    full_sftp_path = f"{base_directory}/{date}/{file_type}/{filename}"
    local_save_path = f"./reactApp/build/public/Images/{date}/{filename}"

    # Check if the file already exists locally
    if os.path.exists(local_save_path):
        relative_path = f"/Images/{date}/{filename}"
        return {"file_url": relative_path}

    # Create local directory if it doesn't exist
    os.makedirs(f"./reactApp/build/public/Images/{date}", exist_ok=True)

    transport = paramiko.Transport((sftp_host, sftp_port))
    transport.connect(username=username, password=password)
    sftp = paramiko.SFTPClient.from_transport(transport)

    try:
        # Download the file if it doesn't exist
        sftp.get(full_sftp_path, local_save_path)
        relative_path = f"/Images/{date}/{filename}"
        return {"file_url": relative_path}
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail=f"File not found")
    finally:
        sftp.close()
        transport.close()


@app.get("/download_pcd")
async def download_file_pcd(file_path: str):
    sftp_host = "10.224.16.61"
    sftp_port = 50022
    username = ""
    password = ""
    base_directory = "/03_Data/Reality_capture_DB/A6_stern/A6_stern"

    # Split the incoming file path
    path_segments = file_path.split("/")
    if len(path_segments) < 3:
        raise HTTPException(status_code=400, detail="Invalid file path format")

    # Extract date and filename
    date, filename = path_segments[0], "/".join(path_segments[2:])
    file_type = "point_clouds"  # Hardcoded as all files are in `point_clouds`

    # Construct the full SFTP and local paths
    full_sftp_path = f"{base_directory}/{date}/{file_type}/{filename}"
    local_directory = f"./reactApp/build/public/PCD/{date}"
    local_save_path = f"{local_directory}/{filename}"

    # Check if the file already exists locally
    if os.path.exists(local_save_path):
        relative_path = f"/PCD/{date}/{filename}"
        return {"file_url": relative_path}

    # Create local directory if it doesn't exist
    os.makedirs(local_directory, exist_ok=True)

    # Initialize SFTP connection
    transport = paramiko.Transport((sftp_host, sftp_port))
    transport.connect(username=username, password=password)
    sftp = paramiko.SFTPClient.from_transport(transport)

    try:
        # Download the file if it doesn't exist
        sftp.get(full_sftp_path, local_save_path)
        relative_path = f"/PCD/{date}/{filename}"
        return {"file_url": relative_path}
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail=f"File not found at {full_sftp_path}")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to download file: {str(e)}")
    finally:
        sftp.close()
        transport.close()



# Function to list directories from SFTP server
def traverse_rooms_by_room(base_directory: str, sftp):
    room_data = {}
    dates = sftp.listdir(base_directory)

    for date in dates:
        date_path = f"{base_directory}/{date}"  # Always use forward slashes
        try:
            # Check if date_path is a directory
            if not (sftp.lstat(date_path).st_mode & 0o40000):
                continue

            # Define subdirectories for images and point clouds
            subdirectories = {
                "images": f"{date_path}/images/processed",
                "pointclouds": f"{date_path}/point_clouds"
            }

            for file_type, sub_path in subdirectories.items():
                try:
                    files = sftp.listdir(sub_path)
                except FileNotFoundError:
                    print(f"Subdirectory not found: {sub_path}")
                    continue

                for file in files:
                    # Extract room name from the file name (e.g., room01, room02)
                    room_name = file.split("_")[0].capitalize()  # Adjust based on filename format
                    if room_name not in room_data:
                        room_data[room_name] = {}

                    if date not in room_data[room_name]:
                        room_data[room_name][date] = {
                            "images": [],
                            "videos": [],
                            "pointclouds": []
                        }

                    # Add file to appropriate room, date, and file type
                    room_data[room_name][date][file_type].append({
                        "src": f"/{file_type.capitalize()}/{date}/{file}",
                        "type": file_type[:-1]  # Remove trailing 's' (e.g., 'images' -> 'image')
                    })
        except IOError as e:
            print(f"Error accessing date path {date_path}: {e}")
            continue

    return room_data

def list_dates(directory: str, sftp):
    dates = []
    for folder in sftp.listdir(directory):
        folder_path = f"{directory}/{folder}"  # Always use forward slashes
        try:
            # Check if it's a directory using lstat
            if sftp.lstat(folder_path).st_mode & 0o40000:  # Directory check
                dates.append(folder)
            else:
                print(f"Skipping non-directory: {folder_path}")
        except IOError as e:
            print(f"Error accessing {folder_path}: {e}")
            continue
    return dates

from datetime import datetime  # Import datetime for date formatting

def traverse_rooms_by_room(base_directory: str, sftp):
    room_data = {}
    dates = sftp.listdir(base_directory)

    for date in dates:
        try:
            # Format the date from 'YYYYMMDD' to 'YYYY-MM-DD'
            formatted_date = datetime.strptime(date, "%Y%m%d").strftime("%Y-%m-%d")
        except ValueError:
            print(f"Invalid date format: {date}")
            continue

        date_path = f"{base_directory}/{date}"  # Use original date for file paths
        try:
            # Check if date_path is a directory
            if not (sftp.lstat(date_path).st_mode & 0o40000):
                continue

            # Define subdirectories for images and point clouds
            subdirectories = {
                "images": f"{date_path}/images/processed",
                "pointclouds": f"{date_path}/point_clouds"
            }

            for file_type, sub_path in subdirectories.items():
                try:
                    files = sftp.listdir(sub_path)
                except FileNotFoundError:
                    print(f"Subdirectory not found: {sub_path}")
                    continue

                for file in files:
                    # Extract room name from the file name and remove extension
                    room_name = os.path.splitext(file.split("_")[0].capitalize())[0]
                    if room_name not in room_data:
                        room_data[room_name] = {}

                    if formatted_date not in room_data[room_name]:
                        room_data[room_name][formatted_date] = {
                            "images": [],
                            "videos": [],
                            "pointclouds": []
                        }

                    # Add file to appropriate room, date, and file type
                    room_data[room_name][formatted_date][file_type].append({
                        "src": f"/{file_type.capitalize()}/{date}/{file}",  # Use original date in file paths
                        "type": file_type[:-1]  # Remove trailing 's' (e.g., 'images' -> 'image')
                    })
        except IOError as e:
            print(f"Error accessing date path {date_path}: {e}")
            continue

    return room_data


@app.get("/get-thumbnails-by-date")
async def get_thumbnails_by_date(date: str):
    """
    Fetch all thumbnails for a specific date.
    """
    sftp_host = "10.224.16.61"
    sftp_port = 50022
    username = ""
    password = ""

    transport = paramiko.Transport((sftp_host, sftp_port))
    transport.connect(username=username, password=password)
    sftp = paramiko.SFTPClient.from_transport(transport)

    try:
        base_directory = "/03_Data/Reality_capture_DB/A6_stern/A6_stern"
        room_data = traverse_rooms_by_room(base_directory, sftp)

        # Filter room data for the specified date
        filtered_data = {}
        for room_name, dates in room_data.items():
            if date in dates:
                filtered_data[room_name] = {date: dates[date]}

        if not filtered_data:
            raise HTTPException(status_code=404, detail=f"No thumbnails found for date {date}")

        return filtered_data
    except FileNotFoundError as e:
        return {"error": f"Path not found: {e}"}
    finally:
        sftp.close()
        transport.close()


@app.get("/get-thumbnails")
async def get_thumbnails():
    sftp_host = "10.224.16.61"
    sftp_port = 50022
    username = ""
    password = ""

    transport = paramiko.Transport((sftp_host, sftp_port))
    transport.connect(username=username, password=password)
    sftp = paramiko.SFTPClient.from_transport(transport)

    try:
        base_directory = "/03_Data/Reality_capture_DB/A6_stern/A6_stern"
        room_data = traverse_rooms_by_room(base_directory, sftp)
        return room_data
    except FileNotFoundError as e:
        return {"error": f"Path not found: {e}"}
    finally:
        sftp.close()
        transport.close()


@app.get("/get-dates")
async def get_dates():
    sftp_host = "10.224.16.61"
    sftp_port = 50022
    username = ""
    password = ""  # Replace with secure storage in production

    transport = paramiko.Transport((sftp_host, sftp_port))
    transport.connect(username=username, password=password)
    sftp = paramiko.SFTPClient.from_transport(transport)

    try:
        base_path = "/03_Data/Reality_capture_DB/A6_stern/A6_stern"
        dates = list_dates(base_path, sftp)
        return {"dates": dates}
    except FileNotFoundError as e:
        return {"error": f"Path not found: {e}"}
    finally:
        sftp.close()
        transport.close()


@app.get("/test-path")
async def test_path():
    sftp_host = "10.224.16.61"
    sftp_port = 50022
    username = ""
    password = ""

    transport = paramiko.Transport((sftp_host, sftp_port))
    transport.connect(username=username, password=password)
    sftp = paramiko.SFTPClient.from_transport(transport)

    try:
        base_path = "/03_Data/Reality_capture_DB/A6_stern/A6_stern"
        print(f"Base path: {base_path}")
        print("Listing directories...")

        folders = sftp.listdir(base_path)
        return {"folders": folders}
    except FileNotFoundError as e:
        return {"error": str(e)}
    finally:
        sftp.close()
        transport.close()

