import React, { useEffect, useState } from 'react';
import Thumbnail from '../../components/Thumbnail';
import { FaCalendarAlt } from 'react-icons/fa';

interface CompareFileExplorerProps {
  selectedDate: string;
  onFileSelect: (fileUrl: string) => void;
  disabledFile: string | null;
  className?: string;
  onBackToCalendar: () => void;
}

interface Media {
  src: string;
  type: 'image' | 'video' | 'pointcloud';
}

interface RoomData {
  images?: Media[];
  videos?: Media[];
  pointclouds?: Media[];
}

const CompareFileExplorer: React.FC<CompareFileExplorerProps> = ({
  selectedDate,
  onFileSelect,
  disabledFile,
  className,
  onBackToCalendar,
}) => {
  const [activeTab, setActiveTab] = useState<'images' | 'videos' | 'pointclouds'>('images');
  const [collapsedRooms, setCollapsedRooms] = useState<{ [room: string]: boolean }>({});
  const [thumbnailDataByDate, setThumbnailDataByDate] = useState<{ [room: string]: RoomData }>({});
  const [loading, setLoading] = useState<boolean>(true);

  // Tracks download states for each src: true = downloading, false = finished/not started
  const [downloadStates, setDownloadStates] = useState<{ [src: string]: boolean }>({});

  useEffect(() => {
    const fetchThumbnailsByDate = async () => {
      setLoading(true);
      console.log(`[DEBUG] Fetching thumbnails for date: ${selectedDate}`);
      try {
        const response = await fetch(`https://guiapi.smartconstructionresearch.com/get-thumbnails-by-date?date=${encodeURIComponent(selectedDate)}`);
        console.log(`[DEBUG] API Response Status: ${response.status}`);
        if (!response.ok) {
          throw new Error('Failed to fetch thumbnails');
        }
        const data = await response.json();
        console.log(`[DEBUG] Thumbnails fetched successfully:`, data);
        setThumbnailDataByDate(data);
      } catch (error) {
        console.error(`[ERROR] Failed to fetch thumbnails:`, error);
        setThumbnailDataByDate({});
      } finally {
        setLoading(false);
      }
    };

    fetchThumbnailsByDate();
  }, [selectedDate]);

  // After thumbnailDataByDate is updated, trigger download for all images
  useEffect(() => {
    // Collect all media sources
    const allMediaSrcs: string[] = [];
    Object.values(thumbnailDataByDate).forEach((roomData: any) => {
      const dateData = roomData[selectedDate];
      if (dateData) {
        if (dateData.images) {
          allMediaSrcs.push(...dateData.images.map((m: Media) => m.src));
        }
        if (dateData.videos) {
          allMediaSrcs.push(...dateData.videos.map((m: Media) => m.src));
        }
        if (dateData.pointclouds) {
          allMediaSrcs.push(...dateData.pointclouds.map((m: Media) => m.src));
        }
      }
    });

    // For each src, call the download API if not already downloaded
    allMediaSrcs.forEach((src) => {
      if (downloadStates[src] === undefined) {
        // Mark as downloading
        setDownloadStates((prev) => ({ ...prev, [src]: true }));
        callDownloadApi(src)
          .then(() => {
            // Once done, mark as not downloading
            setDownloadStates((prev) => ({ ...prev, [src]: false }));
          })
          .catch(() => {
            // In case of error, still set to false to avoid infinite loading
            setDownloadStates((prev) => ({ ...prev, [src]: false }));
          });
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [thumbnailDataByDate]);

  const callDownloadApi = async (src: string) => {
    console.log(`[DEBUG] Starting download for: ${src}`);
    const baseIndex = src.indexOf('/Images/');
    if (baseIndex !== -1) {
      const relativePath = src.substring(baseIndex + '/Images/'.length);
      // Convert to 'images' path
      const adjustedPath = relativePath.replace(/(\/)/, '/images/');
      const downloadUrl = `https://guiapi.smartconstructionresearch.com/download?file_path=${encodeURIComponent(adjustedPath)}`;
      console.log(`[DEBUG] Calling download API: ${downloadUrl}`);
      await fetch(downloadUrl);
      console.log(`[DEBUG] Download completed for: ${src}`);
    } else {
      console.warn(`[WARN] Could not parse image path from: ${src}`);
    }
  };

  const toggleRoomCollapse = (room: string) => {
    setCollapsedRooms((prevState) => ({
      ...prevState,
      [room]: !prevState[room],
    }));
    console.log(`[DEBUG] Toggled collapse state for room: ${room}`);
  };

  const renderThumbnails = (thumbnails: Media[]) => {
    console.log(`[DEBUG] Rendering thumbnails:`, thumbnails);
    return thumbnails.map((thumbnail, index) => {
      const fileName = thumbnail.src.split('/').pop();
      const isDisabled = thumbnail.src === disabledFile;
      const isDownloading = downloadStates[thumbnail.src];

      return (
        <div
          key={index}
          className={`flex flex-col cursor-pointer ${isDisabled ? 'opacity-30 cursor-not-allowed' : ''}`}
          onClick={() => {
            if (!isDisabled && !isDownloading) {
              onFileSelect(thumbnail.src);
              console.log(`[DEBUG] File selected: ${thumbnail.src}`);
            }
          }}
        >
          {isDownloading ? (
            <div className="flex flex-col items-center justify-center h-32 border">
              <p>Downloading...</p>
            </div>
          ) : (
            <Thumbnail src={thumbnail.src} type={thumbnail.type} />
          )}
          <p className="text-sm text-center text-gray-600 dark:text-gray-200 mt-2">{fileName}</p>
        </div>
      );
    });
  };

  const renderRoomContent = () => {
    console.log(`[DEBUG] Rendering room content for data:`, thumbnailDataByDate);

    return Object.entries(thumbnailDataByDate).map(([room, dates]) => {
      const roomData = dates[selectedDate];

      if (!roomData) {
        console.log(`[DEBUG] No data found for room: ${room} on date: ${selectedDate}`);
        return null;
      }

      return (
        <div key={room} className="mb-4">
          <div
            onClick={() => toggleRoomCollapse(room)}
            className="flex items-center cursor-pointer bg-gray-100 dark:bg-gray-800 px-4 py-3 rounded-md shadow hover:shadow-lg transition duration-200 ease-in-out"
          >
            <h3 className="font-semibold text-lg text-gray-800 dark:text-gray-200 flex-grow">
              {room}
              <span className="text-sm text-gray-500 dark:text-gray-400 ml-2">
                ({(roomData[activeTab] || []).length})
              </span>
            </h3>
            <svg
              className={`transition-transform duration-200 transform ${collapsedRooms[room] ? '' : 'rotate-90'}`}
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

          <div
            style={{
              maxHeight: collapsedRooms[room] ? '0px' : '1000px',
              opacity: collapsedRooms[room] ? 0 : 1,
              overflow: 'hidden',
              transition: 'max-height 0.5s ease, opacity 0.5s ease',
              marginTop: collapsedRooms[room] ? '0px' : '1rem',
            }}
          >
            {(roomData[activeTab] || []).length > 0 ? (
              <div className="grid grid-cols-2 gap-4">
                {renderThumbnails(roomData[activeTab] || [])}
              </div>
            ) : (
              <p className="text-center text-bodydark dark:text-gray-400 mt-2">
                No {activeTab} available for this room
              </p>
            )}
          </div>
        </div>
      );
    });
  };

  return (
    <div className={`w-full h-full ${className} bg-white rounded-lg shadow-lg dark:bg-boxdark p-4 relative`}>
      {/* Top Bar with Title and Back Button */}
      <div className="flex justify-between items-center mb-4">
        <h1 className="text-xl font-bold text-black dark:text-white">File Explorer</h1>
        <button
          onClick={onBackToCalendar}
          className="text-gray-300 hover:text-primary transition-transform transform hover:scale-110"
          aria-label="Back to Calendar"
        >
          <FaCalendarAlt size={20} />
        </button>
      </div>

      <p className="text-sm text-gray-400 mb-4">
        Selected Date: <span className="text-white font-semibold">{selectedDate}</span>
      </p>

      {/* Tabs */}
      <div className="flex border-b border-gray-300 dark:border-strokedark">
        <button
          className={`flex-1 px-4 py-2 text-sm font-medium ${
            activeTab === 'images' ? 'border-b-2 border-primary text-primary dark:text-white' : 'text-bodydark1 dark:text-gray-300 hover:text-primary'
          }`}
          onClick={() => setActiveTab('images')}
        >
          Images
        </button>
        <button
          className={`flex-1 px-4 py-2 text-sm font-medium ${
            activeTab === 'videos' ? 'border-b-2 border-primary text-primary dark:text-white' : 'text-bodydark1 dark:text-gray-300 hover:text-primary'
          }`}
          onClick={() => setActiveTab('videos')}
        >
          Videos
        </button>
        <button
          className={`flex-1 px-4 py-2 text-sm font-medium ${
            activeTab === 'pointclouds' ? 'border-b-2 border-primary text-primary dark:text-white' : 'text-bodydark1 dark:text-gray-300 hover:text-primary'
          }`}
          onClick={() => setActiveTab('pointclouds')}
        >
          Pointcloud Data
        </button>
      </div>

      <div className="p-4 overflow-y-auto max-h-[550px]">
        {loading ? <p>Loading...</p> : renderRoomContent()}
      </div>
    </div>
  );
};

export default CompareFileExplorer;
