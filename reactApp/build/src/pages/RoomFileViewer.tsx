// RoomFileViewer.tsx
import React, { useState, useEffect } from 'react';
import Thumbnail from '../components/Thumbnail';
import Breadcrumb from '../components/Breadcrumbs/Breadcrumb';
import { useNavigate, useLocation } from 'react-router-dom';

interface FileData {
  src: string;
  type: 'image' | 'video' | 'pointcloud';
}

interface DateData {
  images: FileData[];
  videos: FileData[];
  pointclouds: FileData[];
}

interface RoomData {
  [date: string]: DateData;
}

const RoomFileViewer: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'images' | 'videos' | 'pointclouds'>('images');
  const [collapsedDates, setCollapsedDates] = useState<{ [date: string]: boolean }>({});
  const [roomData, setRoomData] = useState<RoomData>({});
  const navigate = useNavigate();
  const location = useLocation();
  const room = location.state?.room || 'defaultRoom';

  // Fetch data from API on mount
  useEffect(() => {
    const fetchData = async () => {
      try {
        const response = await fetch('https://guiapi.smartconstructionresearch.com/get-thumbnails');
        if (!response.ok) {
          console.error('Failed to fetch thumbnails');
          return;
        }

        const data = await response.json();
        // The data structure is assumed to look like:
        // {
        //   "Room02": {
        //       "2024-10-25": {
        //          "images": [...],
        //          "videos": [...],
        //          "pointclouds": [...]
        //       },
        //       ...
        //   },
        //   "Room03": { ... },
        //   ...
        // }

        // Extract room data. The room might be named "room2" but in API it's "Room02".
        // Let's unify naming by capitalizing and zero-padding as needed. 
        // If room = "room2" => we try "Room02"
        // If room = "room10" => "Room10" (assuming no leading zero needed for two digits)
        const roomNumberMatch = room.match(/(\d+)$/);
        let formattedRoomName = room.charAt(0).toUpperCase() + room.slice(1);
        if (roomNumberMatch) {
          const num = parseInt(roomNumberMatch[0], 10);
          const prefix = "Room";
          // If you need zero-padding for single digit: "Room02"
          // If not needed, just "Room2"
          // Given the example, let's assume single-digit rooms are zero-padded:
          formattedRoomName = `${prefix}${num < 10 ? '0' + num : num}`;
        }

        const fetchedRoomData = data[formattedRoomName] || {};
        // Normalize the data so it matches the structure used locally
        // Already matches the structure: { date: { images: [], videos: [], pointclouds: [] } }

        setRoomData(fetchedRoomData);
      } catch (error) {
        console.error('Error fetching data:', error);
      }
    };

    fetchData();
  }, [room]);

  // Once roomData changes, set collapsed states based on if files exist for the active tab
  useEffect(() => {
    const initialCollapsedDates: { [date: string]: boolean } = {};
    Object.keys(roomData).forEach((date) => {
      const hasFiles = (roomData[date]?.[activeTab] || []).length > 0;
      initialCollapsedDates[date] = !hasFiles;
    });
    setCollapsedDates(initialCollapsedDates);
  }, [roomData, activeTab]);

  // Calculate totals
  const totalImageCount = Object.values(roomData)
    .flatMap(dateData => dateData.images || [])
    .length;

  const totalVideoCount = Object.values(roomData)
    .flatMap(dateData => dateData.videos || [])
    .length;

  const totalPointcloudCount = Object.values(roomData)
    .flatMap(dateData => dateData.pointclouds || [])
    .length;

  const toggleCollapse = (date: string) => {
    setCollapsedDates((prevState) => ({
      ...prevState,
      [date]: !prevState[date],
    }));
  };

  const checkAndDownloadIfNeeded = async (filePath: string) => {
    try {
      // Check if file exists by sending HEAD request
      const response = await fetch(filePath, { method: 'HEAD' });
      if (!response.ok) {
        // File doesn't exist locally, attempt download
        // Extract relative path for download endpoint:
        // Our filePath might look like: "/Images/20241009/room02.jpg"
        // download endpoint expects: file_path=20241009%2Fimages%2Froom02.jpg 
        // Based on the given example and instructions, we might need to transform the path:
        // Original: "/Images/20241009/room02.jpg"
        // After removing leading slash: "Images/20241009/room02.jpg"
        // Replace "Images" with "images" (lowercase) if required by server:
        // The example download endpoint is: /download?file_path=20241106%2Fimages%2Froom06.jpg
        // So let's transform "/Images/20241009/room02.jpg" -> "20241009/images/room02.jpg"

        let normalizedPath = filePath.replace(/^\//, ''); // Remove leading slash
        normalizedPath = normalizedPath.replace(/^Images\//, 'images/'); // If needed, adjust the directory to lowercase
        const filePathEncoded = encodeURIComponent(normalizedPath);

        const downloadURL = `https://guiapi.smartconstructionresearch.com/download?file_path=${filePathEncoded}`;
        const downloadResponse = await fetch(downloadURL);
        if (!downloadResponse.ok) {
          console.error('Failed to download file:', filePath);
        } else {
          console.log('File downloaded successfully:', filePath);
        }
      }
    } catch (error) {
      console.error('Error checking/downloading file:', error);
    }
  };

  const renderThumbnails = (thumbnails: FileData[]) => {
    return thumbnails.map((thumbnail, index) => {
      const parts = thumbnail.src.split('/');
      const dateSegment = parts.find((segment) => /^\d{8}$/.test(segment));
      const fileName = parts.pop();
      const hdImagePath = parts.includes('thumbnails')
        ? thumbnail.src
        : `/Images/${dateSegment}/${fileName}`;

      // Ensure file exists, if not download it:
      checkAndDownloadIfNeeded(hdImagePath);

      return (
        <div
          key={index}
          className="flex flex-col"
          onClick={() => {
            if (thumbnail.type === 'image') {
              navigate('/staticViewerRoom', { state: { imageUrl: hdImagePath } });
            } else if (thumbnail.type === 'pointcloud') {
              navigate('/PCDViewer', { state: { modelUrl: thumbnail.src } });
            }
          }}
        >
          <Thumbnail src={hdImagePath} type={thumbnail.type} />
          <p className="text-sm text-center text-gray-600 dark:text-gray-200 mt-2">{fileName}</p>
        </div>
      );
    });
  };

  const filteredData = Object.keys(roomData).map((date) => ({
    date,
    files: roomData[date][activeTab] || [],
  }));

  return (
    <>
      <Breadcrumb pageName={`${room.charAt(0).toUpperCase()}${room.slice(1).replace(/([a-zA-Z]+)(\d+)/, '$1 $2')}`} />
      <div className="w-full bg-white rounded-md shadow-default dark:bg-boxdark dark:text-white">
        <div className="p-4 border-b border-gray-300 dark:border-strokedark">
          <h1 className="text-xl font-bold text-black dark:text-white">
            {`${room.charAt(0).toUpperCase()}${room.slice(1).replace(/([a-zA-Z]+)(\d+)/, '$1 $2')} Files`}
          </h1>
  
          <div className="text-sm text-gray-600 dark:text-gray-400 mt-2 flex space-x-1">
            <p>Images ({totalImageCount}),</p>
            <p>Videos ({totalVideoCount}),</p>
            <p>Pointcloud Data ({totalPointcloudCount})</p>
          </div>
        </div>
  
        <div className="flex border-b border-gray-300 dark:border-strokedark">
          <button
            className={`flex-1 px-4 py-2 text-sm font-medium ${activeTab === 'images' ? 'border-b-2 border-primary text-primary dark:text-white' : 'text-bodydark1 dark:text-gray-300 hover:text-primary'}`}
            onClick={() => setActiveTab('images')}
          >
            Images
          </button>
          <button
            className={`flex-1 px-4 py-2 text-sm font-medium ${activeTab === 'videos' ? 'border-b-2 border-primary text-primary dark:text-white' : 'text-bodydark1 dark:text-gray-300 hover:text-primary'}`}
            onClick={() => setActiveTab('videos')}
          >
            Videos
          </button>
          <button
            className={`flex-1 px-4 py-2 text-sm font-medium ${activeTab === 'pointclouds' ? 'border-b-2 border-primary text-primary dark:text-white' : 'text-bodydark1 dark:text-gray-300 hover:text-primary'}`}
            onClick={() => setActiveTab('pointclouds')}
          >
            Pointcloud Data
          </button>
        </div>
  
        <div className="p-4 space-y-4 mt-4">
          {filteredData.map(({ date, files }) => (
            <div key={date}>
              {/* Collapsible Header */}
              <div
                onClick={() => toggleCollapse(date)}
                className="flex items-center cursor-pointer bg-gray-100 dark:bg-gray-800 px-4 py-3 rounded-md shadow hover:shadow-lg transition duration-200 ease-in-out"
              >
                <h3 className="font-semibold text-lg text-gray-800 dark:text-gray-200 flex-grow">
                  {date}
                  <span className="text-sm text-gray-500 dark:text-gray-400 ml-2">({files.length})</span>
                </h3>
                <svg
                  className={`transition-transform duration-200 transform ${collapsedDates[date] ? '' : 'rotate-90'}`}
                  width="16"
                  height="16"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    fillRule="evenodd"
                    clipRule="evenodd"
                    d="M4.41107 6.9107C4.73651 6.58527 5.26414 6.58527 5.58958 6.9107L10.0003 11.3214L14.4111 6.91071C14.7365 6.58527 15.2641 6.58527 15.5896 6.91071C15.915 7.23614 15.915 7.76378 15.5896 8.08922L10.5896 13.0892C10.2641 13.4147 9.73651 13.4147 9.41107 13.0892L4.41107 8.08922C4.08563 7.76378 4.08563 7.23614 4.41107 6.9107Z"
                    fill="currentColor"
                  />
                </svg>
              </div>
  
              {/* Animated Collapsible Content */}
              <div
                style={{
                  maxHeight: collapsedDates[date] ? '0px' : '500px',
                  opacity: collapsedDates[date] ? 0 : 1,
                  overflow: 'hidden',
                  transition: 'max-height 0.3s ease, opacity 0.3s ease',
                }}
              >
                {files.length > 0 ? (
                  <div className="grid grid-cols-2 gap-4 mt-2">
                    {renderThumbnails(files)}
                  </div>
                ) : (
                  <p className="text-center text-bodydark dark:text-gray-400 mt-2">
                    No {activeTab} available for this date
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
};

export default RoomFileViewer;
