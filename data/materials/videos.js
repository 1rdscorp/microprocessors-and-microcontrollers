/* =====================================================================
 *  VIDEOS  —  category id: "videos"
 * ---------------------------------------------------------------------
 *  YouTube video (embedded on the page, thumbnail shown automatically):
 *
 *  {
 *    id: "pi-5-setup-video",
 *    title: "Setting up a Raspberry Pi 5",
 *    subcategory: "Setup & Basics",
 *    description: "Short description.",
 *    youtube: "https://www.youtube.com/watch?v=XXXXXXXXXXX", // link or 11-char ID
 *    duration: "12 min",
 *    author: "Channel name",
 *    tags: ["setup"],
 *    added: "2026-12-03",
 *  },
 *
 *  Your own video file (keep it small — GitHub limit is 100 MB):
 *    video: "files/videos/my-clip.mp4",
 *    image: "files/images/my-clip-poster.jpg",   // optional thumbnail
 * ===================================================================== */

addMaterials("videos", [
  {
    id: "raspberry-pi-youtube",
    title: "Raspberry Pi official YouTube channel",
    subcategory: "Talks & Livestreams",
    description:
      "Product launches, how-to videos and project showcases from Raspberry Pi. Add your favourite videos from it to this library.",
    url: "https://www.youtube.com/@raspberrypi",
    urlLabel: "Open channel",
    author: "Raspberry Pi",
    models: ["Any"],
    tags: ["official", "youtube"],
    added: "2026-12-01",
  },
]);
