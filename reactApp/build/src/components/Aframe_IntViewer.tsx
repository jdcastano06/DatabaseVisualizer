import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import 'aframe';

const Aframe_IntViewer: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const initialModelUrl = location.state?.modelUrl; // Original model URL passed via state

  const [modelUrl, setModelUrl] = useState<string | null>(null); // URL for the downloaded file
  const [loading, setLoading] = useState(false); // Track download/loading state

  const viewerRef = useRef<HTMLDivElement>(null);

  // Extract file name and date from URL
  const fileName = initialModelUrl?.split('/').pop() || "Unknown File";
  const formattedDate = (() => {
    try {
      const dateSegment = initialModelUrl.split('/').find((seg) => /^\d{8}$/.test(seg));
      if (!dateSegment) throw new Error("Date not found");
      return `${dateSegment.slice(0, 4)}-${dateSegment.slice(4, 6)}-${dateSegment.slice(6, 8)}`;
    } catch {
      return "Unknown Date";
    }
  })();

  useEffect(() => {
    if (!initialModelUrl) return;

    const downloadFile = async () => {
      setLoading(true); // Start loading
      try {
        const filePath = initialModelUrl.split('/').slice(1).join('/'); // Remove base URL part
        const response = await fetch(`https://guiapi.smartconstructionresearch.com/download_pcd?file_path=${filePath}`);
        if (!response.ok) {
          throw new Error(`Failed to fetch PCD file: ${response.statusText}`);
        }

        const data = await response.json();
        if (data.file_url) {
          setModelUrl(data.file_url); // Set the downloaded file URL
        } else {
          throw new Error("Invalid API response: file_url missing");
        }
      } catch (error) {
        console.error("Error downloading file:", error);
      } finally {
        setLoading(false); // Stop loading
      }
    };

    downloadFile();
  }, [initialModelUrl]);

  return (
    <div className="w-full max-w-screen-3xl bg-white rounded-md shadow-default dark:bg-boxdark dark:text-white p-4 mx-auto mt-6">
      <div className="flex justify-between items-center border-b border-gray-300 dark:border-strokedark pb-4">
        <div>
          <h1 className="text-xl font-bold text-black dark:text-white">Point Cloud Viewer</h1>
          <p className="text-sm text-black dark:text-gray-400 mt-1">
            Viewing: <span className="font-semibold">{fileName}</span>
            <div className="flex justify-center space-x-1 mt-1">
              <p className="text-sm text-gray-500 dark:text-gray-400">(Date: {formattedDate})</p>
            </div>
          </p>
        </div>
      </div>

      <div ref={viewerRef} className="relative flex w-full h-[70vh] mt-4 bg-gray-700 rounded-lg overflow-hidden shadow-lg">
        {loading ? (
          <div className="flex items-center justify-center w-full h-full text-white text-lg">
            Downloading...
          </div>
        ) : modelUrl ? (
          <a-scene embedded>
            <a-entity
              gltf-model={modelUrl}
              position="0 0 -3"
              rotation="0 180 0"
              scale="0.5 0.5 0.5"
            ></a-entity>
            <a-camera></a-camera>
          </a-scene>
        ) : (
          <div className="flex items-center justify-center w-full h-full text-white text-lg">
            Failed to load file.
          </div>
        )}
      </div>
    </div>
  );
};

export default Aframe_IntViewer;
