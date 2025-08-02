import React, { useEffect, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import SidebarLinkGroup from "./SidebarLinkGroup";
import Calendar from "../../pages/Calendar";
import FileTree from "../FileTree";
import { useNavigate } from "react-router-dom";

interface SidebarProps {
  sidebarOpen: boolean;
  setSidebarOpen: React.Dispatch<React.SetStateAction<boolean>>;
}

type MediaFiles = {
  images?: string[];
  videos?: string[];
  pointclouds?: string[];
};

const Sidebar: React.FC<SidebarProps> = ({ sidebarOpen, setSidebarOpen }) => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [fileTreeData, setFileTreeData] = useState<Record<string, Record<string, MediaFiles>>>(
    {}
  );
  const [fileTreeOpen, setFileTreeOpen] = useState<{ [key: string]: boolean }>({});
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const fetchFileTreeData = async () => {
      try {
        const response = await fetch("https://guiapi.smartconstructionresearch.com/get-thumbnails");
        const data = await response.json();

        // Transform API response to group by rooms, then dates
        const transformedData: Record<string, Record<string, MediaFiles>> = {};

        Object.entries(data).forEach(([room, dates]) => {
          if (!transformedData[room]) {
            transformedData[room] = {};
          }

          Object.entries(dates as any).forEach(([date, media]: [string, any]) => {
            if (!transformedData[room][date]) {
              transformedData[room][date] = {
                images: [],
                videos: [],
                pointclouds: [],
              };
            }

            transformedData[room][date].images?.push(...media.images.map((img: any) => img.src));
            transformedData[room][date].videos?.push(...media.videos.map((vid: any) => vid.src));
            transformedData[room][date].pointclouds?.push(
              ...media.pointclouds.map((pc: any) => pc.src)
            );
          });
        });

        setFileTreeData(transformedData);
        setLoading(false);
      } catch (error) {
        console.error("Error fetching file tree data:", error);
        setLoading(false);
      }
    };

    fetchFileTreeData();
  }, []);

  const toggleRoomNode = (room: string) => {
    setFileTreeOpen((prev) => ({
      ...prev,
      [room]: !prev[room],
    }));
  };

  const toggleDateNode = (room: string, date: string) => {
    setFileTreeOpen((prev) => ({
      ...prev,
      [`${room}-${date}`]: !prev[`${room}-${date}`],
    }));
  };

  return (
    <div
      className={`fixed h-full transition-all duration-300 ${
        sidebarOpen ? "w-64" : "w-16"
      } bg-gray-800 text-white flex flex-col`}
    >
      {/* Toggle Button */}
      <button
        onClick={() => setSidebarOpen(!sidebarOpen)}
        className="p-2 m-4 mt-5 bg-primary rounded-lg text-white self-end mr-3"
      >
        {sidebarOpen ? (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth={1.5}
            stroke="currentColor"
            className="w-6 h-6"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        ) : (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth={1.5}
            stroke="currentColor"
            className="w-6 h-6"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        )}
      </button>

      {/* Sidebar Content */}
      <div className="flex-grow overflow-y-auto mt-4">
        {loading ? (
          <p className="text-center text-gray-400">Loading...</p>
        ) : (
          <ul className="mb-6 flex flex-col gap-1.5">
            {Object.entries(fileTreeData).map(([room, dates]) => (
              <li key={room}>
                {/* Room Node */}
                <button
                  onClick={() => toggleRoomNode(room)}
                  className="flex items-center justify-between w-full px-4 py-2 text-left bg-gray-700 rounded-lg hover:bg-gray-600"
                >
                  <span>{room}</span>
                  <svg
                    className={`transition-transform ${
                      fileTreeOpen[room] ? "rotate-90" : ""
                    }`}
                    width="16"
                    height="16"
                    viewBox="0 0 20 20"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path
                      fillRule="evenodd"
                      clipRule="evenodd"
                      d="M4.41107 6.9107C4.73651 6.58527 5.26414 6.58527 5.58958 6.9107L10.0003 11.3214L14.4111 6.91071C14.7365 6.58527 15.2641 6.58527 15.5896 6.91071C15.915 7.23614 15.915 7.76378 15.5896 8.08922L10.5896 13.0892C10.2641 13.4147 9.73651 13.4147 9.41107 13.0892L4.41107 8.08922C4.08563 7.76378 4.08563 7.23614 4.41107 6.9107Z"
                      fill="currentColor"
                    />
                  </svg>
                </button>
                {fileTreeOpen[room] && (
                  <ul className="pl-6 mt-2 text-sm">
                    {Object.entries(dates).map(([date, media]) => (
                      <li key={date}>
                        {/* Date Node */}
                        <button
                          onClick={() => toggleDateNode(room, date)}
                          className="flex items-center justify-between w-full px-4 py-2 text-left bg-gray-600 rounded-lg hover:bg-gray-500"
                        >
                          <span>{date}</span>
                          <svg
                            className={`transition-transform ${
                              fileTreeOpen[`${room}-${date}`] ? "rotate-90" : ""
                            }`}
                            width="16"
                            height="16"
                            viewBox="0 0 20 20"
                            fill="none"
                            xmlns="http://www.w3.org/2000/svg"
                          >
                            <path
                              fillRule="evenodd"
                              clipRule="evenodd"
                              d="M4.41107 6.9107C4.73651 6.58527 5.26414 6.58527 5.58958 6.9107L10.0003 11.3214L14.4111 6.91071C14.7365 6.58527 15.2641 6.58527 15.5896 6.91071C15.915 7.23614 15.915 7.76378 15.5896 8.08922L10.5896 13.0892C10.2641 13.4147 9.73651 13.4147 9.41107 13.0892L4.41107 8.08922C4.08563 7.76378 4.08563 7.23614 4.41107 6.9107Z"
                              fill="currentColor"
                            />
                          </svg>
                        </button>
                        {fileTreeOpen[`${room}-${date}`] && (
                          <ul className="pl-6 mt-2">
                            {media.images?.length > 0 && (
                              <li>
                                <strong>Images:</strong>
                                <ul>
                                  {media.images.map((image, idx) => (
                                    <li
                                      key={idx}
                                      onClick={() =>
                                        navigate("/staticViewer", { state: { imageUrl: image } })
                                      }
                                      className="cursor-pointer text-blue-400 hover:underline"
                                    >
                                      {image.split("/").pop()}
                                    </li>
                                  ))}
                                </ul>
                              </li>
                            )}
                            {media.pointclouds?.length > 0 && (
                              <li>
                                <strong>Pointclouds:</strong>
                                <ul>
                                  {media.pointclouds.map((pointcloud, idx) => (
                                    <li
                                      key={idx}
                                      onClick={() =>
                                        navigate("/PCDViewer", { state: { modelUrl: pointcloud } })
                                      }
                                      className="cursor-pointer text-blue-400 hover:underline"
                                    >
                                      {pointcloud.split("/").pop()}
                                    </li>
                                  ))}
                                </ul>
                              </li>
                            )}
                          </ul>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Calendar */}
      <div className="w-full mb-4">
        {sidebarOpen && (
          <div className="w-full px-3.5">
            <Calendar />
          </div>
        )}
      </div>
    </div>
  );
};

export default Sidebar;
