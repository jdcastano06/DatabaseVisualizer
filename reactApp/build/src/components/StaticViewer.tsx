// StaticViewer.tsx
import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import jsPDF from 'jspdf';
import imageDescriptions from '../utils/imageDescriptions';
import { PDFDocument } from 'pdf-lib';


const StaticViewer: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const imageUrl = location.state?.imageUrl || "20241108/images/room04";
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [includeAutoLabeling, setIncludeAutoLabeling] = useState(false);
  const [includeAdditionalComments, setIncludeAdditionalComments] = useState(false);
  const [autoLabelingText, setAutoLabelingText] = useState('');
  const [additionalCommentsText, setAdditionalCommentsText] = useState('');
  const [validationMessage, setValidationMessage] = useState<string | null>(null);
  const [safetyIssue, setSafetyIssue] = useState(false);
  const [qualityIssue, setQualityIssue] = useState(false);
  const [delayed, setDelayed] = useState(false);
  const [displayedText, setDisplayedText] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [imageData, setImageData] = useState<string | null>(null);

  const [isDownloaded, setIsDownloaded] = useState(false);

  const fetchImage = async () => {
    try {
      setIsDownloaded(false); // Reset download state
      const parts = imageUrl.split('/');
      const dateSegment = parts.find((segment) => /^\d{8}$/.test(segment));
      const fileName = parts.pop();
      const fileType = 'images';
      const filePath = `${dateSegment}/${fileType}/${fileName}`;
      const encodedPath = encodeURIComponent(filePath);
  
      const response = await fetch(`https://guiapi.smartconstructionresearch.com/download?file_path=${encodedPath}`);
      if (!response.ok) throw new Error('Failed to fetch image');
      const data = await response.json();
      setImageData(data.file_url);
      setIsDownloaded(true); // Mark as downloaded
    } catch (error) {
      console.error('Error fetching image:', error);
    }
  };
  
  

  useEffect(() => {
    fetchImage();
    setDisplayedText('');
    setIsGenerating(false);
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }
  }, [imageUrl]);

  useEffect(() => {
    return () => {
      setDisplayedText('');
    };
  }, []);

  const extractDateFromPath = (path: string): string => {
    const parts: string[] = path.split('/');
    const dateSegment: string | undefined = parts.find((segment: string) => /^\d{8}$/.test(segment));
    if (!dateSegment) {
      throw new Error("Date not found in the path");
    }
    return `${dateSegment.slice(0, 4)}-${dateSegment.slice(4, 6)}-${dateSegment.slice(6, 8)}`;
  };

  const fileName = imageUrl.split('/').pop();
  let formattedDate: string;
  try {
    formattedDate = extractDateFromPath(imageUrl);
  } catch (error) {
    console.error("Error extracting date:", error);
    formattedDate = "Unknown Date";
  }

  let roomNumber = "Unknown Room";
  const roomMatch = fileName.match(/room(\d+)/i);
  if (roomMatch) {
    roomNumber = `Room ${parseInt(roomMatch[1], 10)}`;
  }

  const handleGenerateAutomaticLabeling = () => {
    const relativePath = imageUrl.split('Images/')[1];
    const description = imageDescriptions[relativePath] || "No description available for this image.";
    setAutoLabelingText(description);
    setDisplayedText('');
    setIsGenerating(true);
    let index = 0;

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }

    const loadingPhases = ['Generating.', 'Generating..', 'Generating...','Generating.', 'Generating..', 'Generating...'];
    let loadingIndex = 0;

    const showLoading = () => {
      if (loadingIndex < loadingPhases.length) {
        setDisplayedText(loadingPhases[loadingIndex]);
        loadingIndex++;
        typingTimeoutRef.current = setTimeout(showLoading, 500);
      } else {
        startTyping();
      }
    };

    const startTyping = () => {
      const typeCharacter = () => {
        if (index <= description.length) {
          setDisplayedText(description.slice(0, index));
          index++;
          typingTimeoutRef.current = setTimeout(typeCharacter, 0.1);
        } else {
          setIsGenerating(false);
        }
      };
      typeCharacter();
    };
    showLoading();
  };

  const openPublishModal = () => setIsModalOpen(true);

  const savedReports = useRef<
    { id: number; title: string; createdAt: string; pdfBlob: Blob }[]
  >([]);

  const publishReports = async () => {
    if (savedReports.current.length === 0) {
      alert('No saved reports to publish.');
      return;
    }
  
    // Create a new PDFDocument for the consolidated report
    const consolidatedPdf = await PDFDocument.create();
  
    for (const report of savedReports.current) {
      const existingPdfBytes = await report.pdfBlob.arrayBuffer(); // Convert Blob to ArrayBuffer
      const existingPdf = await PDFDocument.load(existingPdfBytes); // Load the saved PDF into pdf-lib
  
      // Copy pages from the existing PDF to the new consolidated PDF
      const copiedPages = await consolidatedPdf.copyPages(existingPdf, existingPdf.getPageIndices());
      copiedPages.forEach((page) => consolidatedPdf.addPage(page));
    }
  
    // Save the consolidated PDF and trigger download
    const consolidatedPdfBytes = await consolidatedPdf.save();
    const blob = new Blob([consolidatedPdfBytes], { type: 'application/pdf' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'Consolidated_Reports.pdf';
    link.click();
  
    setIsModalOpen(false);
  };

  const closePublishModal = () => {
    setIsModalOpen(false);
    setIncludeAutoLabeling(false);
    setIncludeAdditionalComments(false);
    setValidationMessage(null);
  };

  const generatePDFReport = (action: 'save' | 'publish') => {
    const doc = new jsPDF();
    const currentDate = new Date().toLocaleDateString();
  
    // Initialize vertical position for content
    let currentY = 40; // Starting Y-coordinate for content placement
  
    // Title Header
    doc.setFont("helvetica", "bold");
    doc.setFontSize(18);
    doc.setTextColor(40);
    doc.text('2D Viewer Report', 105, 15, { align: 'center' });
  
    // Sub-header with Date and Divider
    doc.setFontSize(10);
    doc.setTextColor(80);
    doc.text(`Date: ${currentDate}`, 10, currentY);
    doc.setDrawColor(200);
    doc.setLineWidth(0.5);
    doc.line(10, currentY + 5, 200, currentY + 5);
    currentY += 15; // Adjust for the next section
  
    // Section: Project Information
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(60);
    doc.text("Project Information:", 10, currentY);
    currentY += 10;
  
    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
    doc.text("Project Name:", 10, currentY);
    doc.setFont("helvetica", "italic");
    doc.text("A6_stern", 50, currentY);
    currentY += 10;
  
    doc.setFont("helvetica", "normal");
    doc.text("Generated By:", 10, currentY);
    doc.setFont("helvetica", "italic");
    doc.text("John Doe", 50, currentY);
    currentY += 10;
  
    const roomDescription = fileName.match(/\d+/) ? `Room ${fileName.match(/\d+/)[0]}` : "Room 1";
    const projectZoneDescription = `This report is generated based on ${fileName} of ${roomDescription} taken on ${formattedDate.replace(/-/g, '/')}.`;
    doc.setFont("helvetica", "normal");
    doc.text("Project Zone:", 10, currentY);
    doc.setFont("helvetica", "italic");
    doc.text(projectZoneDescription, 50, currentY, { maxWidth: 140 });
    currentY += 20;
  
    // Section: Automatic Labeling
    if (includeAutoLabeling) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(12);
      doc.setTextColor(60);
      doc.text('State of the construction:', 10, currentY);
      currentY += 10;
  
      doc.setFont("helvetica", "italic");
      doc.setFontSize(11);
  
      // Use content from the text area
      const autoLabelingTextLines = doc.splitTextToSize(
        autoLabelingText || "No automatic labeling information provided.", 
        180
      );
      doc.text(autoLabelingTextLines, 10, currentY);
      currentY += autoLabelingTextLines.length * 6 + 10;
    }
  
    // Section: Additional Comments
    if (includeAdditionalComments) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(12);
      doc.setTextColor(60);
      doc.text('Detailed Comments:', 10, currentY);
      currentY += 10;
  
      doc.setFont("helvetica", "italic");
      doc.setFontSize(11);
  
      const additionalCommentsLines = doc.splitTextToSize(
        additionalCommentsText || "No detailed comments provided.", 
        180
      );
      doc.text(additionalCommentsLines, 10, currentY);
      currentY += additionalCommentsLines.length * 6 + 10;
    }
  
    // Section: Report Flags
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(60);
    doc.text('Report Flags:', 10, currentY);
    currentY += 10;
  
    doc.setFont("helvetica", "italic");
    doc.setFontSize(11);
  
    let flagsText = "The project ";
    if (delayed) {
      flagsText += "is delayed. ";
    } else {
      flagsText += "is on schedule. ";
    }
    if (qualityIssue && safetyIssue) {
      flagsText += "It has both quality and safety issues.";
    } else if (qualityIssue) {
      flagsText += "It has a quality issue.";
    } else if (safetyIssue) {
      flagsText += "It has a safety issue.";
    } else {
      flagsText += "There are no marked issues.";
    }

  
    const flagsTextLines = doc.splitTextToSize(flagsText, 180);
    doc.text(flagsTextLines, 10, currentY);
    currentY += flagsTextLines.length * 6;

    // Generate the PDF Blob
    const pdfBlob = doc.output('blob'); // Generate the PDF as a Blob
    const newReport = {
      id: savedReports.current.length + 1, // Unique ID
      title: `Report ${savedReports.current.length + 1}`, // Title
      createdAt: new Date().toISOString(), // Timestamp
      pdfBlob, // PDF Blob
    };

    // Save the report in memory
    savedReports.current.push(newReport);
    console.log('Report saved:', newReport);

    if (action === 'save') {
      alert('Report saved successfully!');
    } else if (action === 'publish') {
      publishReports(); // Consolidate all saved reports into one
    }
  };
  
  const handleModalPublish = () => {
    if (!includeAutoLabeling && !includeAdditionalComments) {
      setValidationMessage('Please select at least one option to include in the report.');
    } else {
      generatePDFReport('publish');
      closePublishModal();
    }
  };

  return (
    <div className="w-full max-w-screen-3xl bg-white rounded-md shadow-default dark:bg-boxdark dark:text-white p-4 mx-auto mt-6">
      <div className="flex justify-between items-center border-b border-gray-300 dark:border-strokedark pb-4">
        <div>
          <h1 className="text-xl font-bold text-black dark:text-white">Static Viewer</h1>
          <p className="text-sm text-black dark:text-gray-400 mt-1">
            Viewing: <span className="font-semibold">{fileName}</span>
            <div className="flex justify-center space-x-1 mt-1">
              <p className="text-sm text-gray-500 dark:text-gray-400">{roomNumber},</p>
              <span className="text-gray-400"> (Date: {formattedDate})</span>
            </div>
            
          </p>
        </div>

        <div className="flex space-x-4">
          <button
            onClick={() => navigate('/interactiveViewer', { state: { imageUrl } })}
            className="bg-primary text-white font-semibold py-2 px-6 rounded-lg shadow-lg transition-transform duration-300 hover:bg-opacity-60"
          >
            Open in 360 Viewer
          </button>
          <button
            onClick={() => navigate('/A6_stern')}
            className="bg-primary text-white font-semibold py-2 px-3 rounded-lg shadow-lg transition-transform duration-300 hover:scale-105 flex items-center justify-center"
          >
            <svg fill="#ffffff" height="24px" width="24px" viewBox="0 0 288.312 288.312" xmlns="http://www.w3.org/2000/svg">
              <path d="M127.353,3.555c-4.704-4.74-12.319-4.74-17.011,0L15.314,99.653c-4.74,4.788-4.547,12.884,0.313,17.48l94.715,95.785c4.704,4.74,12.319,4.74,17.011,0c4.704-4.74,4.704-12.427,0-17.167l-74.444-75.274h199.474v155.804c0,6.641,5.39,12.03,12.03,12.03c6.641,0,12.03-5.39,12.03-12.03V108.231c0-6.641-5.39-12.03-12.03-12.03H52.704l74.648-75.49C132.056,15.982,132.056,8.295,127.353,3.555z" />
            </svg>
          </button>
        </div>
      </div>

      {/* HD Image Display */}
      <div className="relative w-full h-[70vh] mt-4 bg-gray-700 rounded-lg overflow-hidden shadow-lg flex items-center justify-center">
        {isDownloaded ? (
          <img
            src={imageData || imageUrl} // Use the downloaded image URL or fallback
            alt={fileName}
            className="object-contain w-full h-full rounded-lg"
          />
        ) : (
          <div className="text-gray-500">Loading image...</div> // Placeholder or spinner
        )}
      </div>


      {/* Input fields under the viewer */}
      <div className="flex w-full space-x-4 mt-7">
        
        {/* Automatic Labeling Section */}
        <div 
          className="flex-1 p-4 border border-gray-300 dark:border-strokedark rounded-lg bg-gray-50 dark:bg-gray-800"
          style={{
            scrollbarColor: '#4B5563 #1F2937',
          }}
        >
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            Automatic Labeling
          </label>
          <textarea
              rows={10}
              placeholder="Automatic description..."
              className={`w-full px-4 py-2 border rounded-md shadow-sm dark:bg-gray-800 dark:border-gray-700 dark:text-white focus:outline-none focus:ring focus:ring-primary focus:border-primary${
                displayedText.includes('Generating')
                  ? 'italic text-gray-500' // Apply styles for 'Generating'
                  : ''}`}
              value={displayedText}
              readOnly // Prevent edits during the animation
          />
          {/* Generate Button */}
          <button
            onClick={handleGenerateAutomaticLabeling}
            disabled={isGenerating} // Disable button when generating
            className={`mt-2 py-2 px-4 rounded-lg shadow-md transition-transform duration-300 ${
              isGenerating
                ? 'bg-gray-400 text-gray-600 cursor-not-allowed' // Disabled styles
                : 'bg-indigo-600 text-white hover:bg-indigo-700' // Active styles
            }`}
          >
            Generate
          </button>
        </div>

        {/* Additional Comments Section */}
        <div 
          className="flex-1 p-4 border border-gray-300 dark:border-strokedark rounded-lg bg-gray-50 dark:bg-gray-800"
          style={{
            scrollbarColor: '#4B5563 #1F2937',
          }}
        >
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            Additional Comments
          </label>
          <textarea
            rows={10}
            placeholder="Enter comments"
            className="w-full px-4 py-2 border rounded-md shadow-sm dark:bg-gray-800 dark:border-gray-700 dark:text-white focus:outline-none focus:ring focus:ring-primary focus:border-primary"
            value={additionalCommentsText}
            onChange={(e) => setAdditionalCommentsText(e.target.value)}
          />

          {/* Report Flags (Safety, Quality, Delayed) */}
          <div className="mt-4 ml-1">
            {/* <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Report Flags</p> */}
            <div className="flex space-x-6">
              <label className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  className="form-checkbox h-4 w-4 text-indigo-600 transition duration-150 ease-in-out"
                  checked={safetyIssue}
                  onChange={() => setSafetyIssue(!safetyIssue)}
                />
                <span className="text-gray-700 dark:text-gray-300">Safety Issue</span>
              </label>
              <label className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  className="form-checkbox h-4 w-4 text-indigo-600 transition duration-150 ease-in-out"
                  checked={qualityIssue}
                  onChange={() => setQualityIssue(!qualityIssue)}
                />
                <span className="text-gray-700 dark:text-gray-300">Quality Issue</span>
              </label>
              <label className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  className="form-checkbox h-4 w-4 text-indigo-600 transition duration-150 ease-in-out"
                  checked={delayed}
                  onChange={() => setDelayed(!delayed)}
                />
                <span className="text-gray-700 dark:text-gray-300">Delayed</span>
              </label>
            </div>
          </div>
        </div>


      </div>
      {/* Publish Button for the Entire Form */}
      <div className="flex justify-end mr-5 -mt-15 mb-3 gap-3">
        <button
          // onClick={() => generatePDFReport('save')}
          disabled={isGenerating} 
          className={` font-semibold py-3 px-6 rounded-lg shadow-md transition-transform duration-300 ${
            isGenerating
              ? 'bg-gray-400 text-gray-600 cursor-not-allowed' // Disabled styles
              : 'bg-indigo-600 text-white hover:bg-indigo-700' // Active styles
          }`}
        >
          Save
        </button>
        <button
          onClick={() => openPublishModal()}
          disabled={isGenerating} 
          className={` font-semibold py-3 px-6 rounded-lg shadow-md transition-transform duration-300 ${
            isGenerating
              ? 'bg-gray-400 text-gray-600 cursor-not-allowed' // Disabled styles
              : 'bg-indigo-600 text-white hover:bg-indigo-700' // Active styles
          }`}
        >
          Generate Report
        </button>
      </div>

      {/* Publish Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-gray-800 bg-opacity-75 flex justify-center items-center z-50">
          <div className="bg-white dark:bg-gray-900 p-6 rounded-lg shadow-lg max-w-md w-full">
            <h2 className="text-xl font-semibold mb-4 text-gray-900 dark:text-gray-200">Publish Report</h2>
            <div className="mb-4">
              <label className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  checked={includeAutoLabeling}
                  onChange={() => setIncludeAutoLabeling(!includeAutoLabeling)}
                  className="form-checkbox h-4 w-4 text-indigo-600 transition duration-150 ease-in-out"
                />
                <span className="text-gray-700 dark:text-gray-300">Include Automatic Labeling</span>
              </label>
              <label className="flex items-center space-x-2 mt-2">
                <input
                  type="checkbox"
                  checked={includeAdditionalComments}
                  onChange={() => setIncludeAdditionalComments(!includeAdditionalComments)}
                  className="form-checkbox h-4 w-4 text-indigo-600 transition duration-150 ease-in-out"
                />
                <span className="text-gray-700 dark:text-gray-300">Include Additional Comments</span>
              </label>
            </div>

            {validationMessage && <p className="text-red-600 text-sm mb-4">{validationMessage}</p>}

            <div className="flex justify-end space-x-3">
              <button
                onClick={closePublishModal}
                className="bg-gray-300 dark:bg-gray-700 text-gray-700 dark:text-gray-300 py-2 px-4 rounded-lg"
              >
                Cancel
              </button>
              <button
                onClick={handleModalPublish}
                className="bg-indigo-600 text-white py-2 px-4 rounded-lg shadow-md hover:bg-indigo-700"
              >
                Publish
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default StaticViewer;
