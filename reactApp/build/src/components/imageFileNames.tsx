// Array of filenames (without paths)
const imageFilenames = ['room02.jpg', 'room03.jpg', 'room04.jpg',  'room05.jpg', 'room06.jpg'];

// Generate thumbnails with full paths
const imageThumbnails = imageFilenames.map((filename) => ({
  src: `/Images/thumbnails/${filename}`, // Assuming these images are in `public/images/thumbnails`
  type: 'image',
}));
