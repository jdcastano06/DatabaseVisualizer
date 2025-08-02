import React, { useEffect, useState } from 'react';
import { useSelectedDate } from '../../components/selectedDate ';
import Thumbnail from '../../components/Thumbnail';
import Breadcrumb from '../../components/Breadcrumbs/Breadcrumb';
import { useNavigate } from 'react-router-dom';
import { getHDImagePath } from '../../utils/pathutils';

// Define types for the data structure
interface Media {
  src: string;
  type: "image" | "video" | "pointcloud";
}

interface RoomData {
  images: Media[];
  videos: Media[];
  pointclouds: Media[];
}

interface DateData {
  [room: string]: RoomData;
}

interface ThumbnailDataByDate {
  [date: string]: {
    rooms: DateData;
  };
}





const FileExplorer: React.FC = () => {
  const { selectedDate } = useSelectedDate();
  const [activeTab, setActiveTab] = useState<"images" | "videos" | "pointclouds">("images");
  const [collapsedRooms, setCollapsedRooms] = useState<{ [room: string]: boolean }>({});
  const [thumbnailDataByDate, setThumbnailDataByDate] = useState<ThumbnailDataByDate>({});
  const [loading, setLoading] = useState<boolean>(true);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchThumbnails = async () => {
      try {
        const response = await fetch("https://guiapi.smartconstructionresearch.com/get-thumbnails");
        const data = await response.json();

        // Transform the data to match ThumbnailDataByDate structure
        const transformedData: ThumbnailDataByDate = {};
        Object.entries(data).forEach(([room, dates]) => {
          Object.entries(dates as any).forEach(([date, media]: [string, any]) => {
            if (!transformedData[date]) {
              transformedData[date] = { rooms: {} };
            }

            if (!transformedData[date].rooms[room]) {
              transformedData[date].rooms[room] = { images: [], videos: [], pointclouds: [] };
            }

            transformedData[date].rooms[room].images.push(...media.images);
            transformedData[date].rooms[room].videos.push(...media.videos);
            transformedData[date].rooms[room].pointclouds.push(...media.pointclouds);
          });
        });

        setThumbnailDataByDate(transformedData);
        setLoading(false);
      } catch (error) {
        console.error("Error fetching thumbnails:", error);
        setLoading(false);
      }
    };

    fetchThumbnails();
  }, []);

  const thumbnailsForSelectedDate = selectedDate
    ? thumbnailDataByDate[selectedDate]?.rooms || {}
    : {};

  const toggleRoomCollapse = (room: string) => {
    setCollapsedRooms((prevState) => ({
      ...prevState,
      [room]: !prevState[room],
    }));
  };

  const calculateFileCounts = () => {
    let imageCount = 0;
    let videoCount = 0;
    let pointcloudCount = 0;

    Object.values(thumbnailsForSelectedDate).forEach((room) => {
      imageCount += room.images.length;
      videoCount += room.videos.length;
      pointcloudCount += room.pointclouds.length;
    });

    return { imageCount, videoCount, pointcloudCount };
  };

  const { imageCount, videoCount, pointcloudCount } = calculateFileCounts();

  useEffect(() => {
    const initialCollapsedRooms: { [room: string]: boolean } = {};

    // Collapse rooms that have no data for the active tab
    Object.entries(thumbnailsForSelectedDate).forEach(([room, media]) => {
      const hasFiles = (media[activeTab] || []).length > 0;
      initialCollapsedRooms[room] = !hasFiles; // Set true (collapsed) if no files
    });

    setCollapsedRooms(initialCollapsedRooms);
  }, [activeTab, thumbnailsForSelectedDate]);
  interface ThumbnailProps {
    src: string;
    type: string;
    fetchImage: (src: string) => Promise<string>;
  }
  
  const Thumbnail: React.FC<ThumbnailProps> = ({ src, type, fetchImage }) => {
    const [imageSrc, setImageSrc] = useState<string>(src);
    const [isDownloaded, setIsDownloaded] = useState<boolean>(false);
  
    useEffect(() => {
      const updateImagePath = async () => {
        if (type === "image") {
          setIsDownloaded(false);
          const downloadedSrc = await fetchImage(src);
          setImageSrc(downloadedSrc);
          setIsDownloaded(true);
        }
      };
  
      updateImagePath();
    }, [src, type, fetchImage]);
  
    return (
      <div className="relative">
        {!isDownloaded ? (
          <div className="flex items-center justify-center w-full h-auto bg-gray-200 rounded-lg">
            <p className="text-sm text-gray-500">Downloading...</p>
          </div>
        ) : (
          <img
            src={imageSrc}
            alt="thumbnail"
            className="w-full h-auto rounded-lg shadow-sm"
          />
        )}
      </div>
    );
  };
  
  
  const handleImageDisplay = async (src: string) => {
    const pathSegments = src.split("/");
    const type = pathSegments[1].toLowerCase();
    const date = pathSegments[2];
    const filename = pathSegments[3];
    const filePath = `${date}/${type}/${filename}`;
  
    try {
      const response = await fetch(`https://guiapi.smartconstructionresearch.com/download?file_path=${encodeURIComponent(filePath)}`);
      if (!response.ok) {
        throw new Error("Failed to fetch image");
      }
      const data = await response.json();
      return data.file_url; // Use the file_url path returned by the API
    } catch (error) {
      console.error("Error fetching image:", error);
      return src; // Fallback to the original source
    }
  };
  

  const renderThumbnails = (thumbnails: Media[]) => {
    return (
      <div className="grid grid-cols-2 gap-4">
        {thumbnails.map((thumbnail, index) => {
          const fileName = thumbnail.src.split("/").pop();
          return (
            <div key={index} className="flex flex-col mb-4 max-w-s">
              <div
                onClick={() => {
                  if (thumbnail.type === "image") {
                    navigate("/staticViewer", {
                      state: { imageUrl: thumbnail.src },
                    });
                  } else if (thumbnail.type === "pointcloud") {
                    navigate("/PCDViewer", { state: { modelUrl: thumbnail.src } });
                  }
                }}
                className="cursor-pointer"
              >
                <Thumbnail
                  src={thumbnail.src}
                  type={thumbnail.type}
                  fetchImage={handleImageDisplay}
                />
              </div>
              <p className="text-sm text-center text-gray-600 dark:text-gray-200 mt-2">
                {fileName}
              </p>
            </div>
          );
        })}
      </div>
    );
  };
  

  const renderContent = () => {
    if (loading) {
      return <p className="text-center text-gray-400">Loading...</p>;
    }

    if (Object.keys(thumbnailsForSelectedDate).length === 0) {
      return <p className="text-center text-bodydark dark:text-gray-400">No files available</p>;
    }

    return Object.entries(thumbnailsForSelectedDate).map(([room, media]) => (
      <div key={room} className="mb-4">
        <div
          onClick={() => toggleRoomCollapse(room)}
          className="flex items-center cursor-pointer bg-gray-100 dark:bg-gray-800 px-4 py-3 rounded-md shadow hover:shadow-lg transition duration-200 ease-in-out"
        >
          <h3 className="font-semibold text-lg text-gray-800 dark:text-gray-200 flex-grow">
            {room}
            <span className="text-sm text-gray-500 dark:text-gray-400 ml-2">
              ({(media[activeTab] || []).length})
            </span>
          </h3>
          <svg
            className={`transition-transform duration-200 transform ${collapsedRooms[room] ? "" : "rotate-90"}`}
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
            maxHeight: collapsedRooms[room] ? "0px" : "1000px",
            opacity: collapsedRooms[room] ? 0 : 1,
            overflow: "hidden",
            transition: "max-height 0.5s ease, opacity 0.5s ease",
            marginTop: collapsedRooms[room] ? "0px" : "1rem",
          }}
        >
          {(media[activeTab] || []).length > 0 ? (
            renderThumbnails(media[activeTab])
          ) : (
            <p className="text-center text-bodydark dark:text-gray-400 mt-2">
              No {activeTab} available for this room
            </p>
          )}
        </div>
      </div>
    ));
  };

  return (
    <>
      <Breadcrumb pageName={`${selectedDate}`} />
      <div className="w-full bg-white rounded-md shadow-default dark:bg-boxdark dark:text-white">
        <div className="p-4 border-b border-gray-300 dark:border-strokedark">
          <h1 className="text-xl font-bold text-black dark:text-white">
            Selected Date: <span className="font-semibold">{selectedDate || "None"}</span>
          </h1>
          <p className="text-sm text-black dark:text-gray-400 mt-2">
            Images ({imageCount}), Videos ({videoCount}), Pointcloud data ({pointcloudCount})
          </p>
        </div>

        <div className="flex border-b border-gray-300 dark:border-strokedark">
          <button
            className={`flex-1 px-4 py-2 text-sm font-medium ${
              activeTab === "images" ? "border-b-2 border-primary text-primary dark:text-white" : "text-bodydark1 dark:text-gray-300 hover:text-primary"
            }`}
            onClick={() => setActiveTab("images")}
          >
            Images
          </button>
          <button
            className={`flex-1 px-4 py-2 text-sm font-medium ${
              activeTab === "videos" ? "border-b-2 border-primary text-primary dark:text-white" : "text-bodydark1 dark:text-gray-300 hover:text-primary"
            }`}
            onClick={() => setActiveTab("videos")}
          >
            Videos
          </button>
          <button
            className={`flex-1 px-4 py-2 text-sm font-medium ${
              activeTab === "pointclouds" ? "border-b-2 border-primary text-primary dark:text-white" : "text-bodydark1 dark:text-gray-300 hover:text-primary"
            }`}
            onClick={() => setActiveTab("pointclouds")}
          >
            Pointcloud Data
          </button>
        </div>

        <div className="p-4">{renderContent()}</div>
      </div>
    </>
  );
};

export default FileExplorer;
