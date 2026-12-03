/* =====================================================================
 *  OTHER MATERIALS  —  category id: "other"
 * ---------------------------------------------------------------------
 *  Books, magazines, websites, communities, courses, suppliers…
 *
 *  {
 *    id: "my-link",
 *    title: "Name",
 *    subcategory: "Websites & Communities",
 *    description: "Why it's useful.",
 *    url: "https://…",
 *    tags: ["community"],
 *    added: "2026-12-03",
 *  },
 * ===================================================================== */

addMaterials("other", [
  {
    id: "the-magpi",
    title: "The MagPi magazine",
    subcategory: "Books & Magazines",
    description:
      "The official Raspberry Pi magazine, full of projects, tutorials and reviews. Every issue can be downloaded as a free PDF.",
    url: "https://magpi.raspberrypi.com/",
    icon: "📰",
    models: ["Any"],
    tags: ["magazine", "pdf", "projects", "official"],
    added: "2026-11-29",
  },
  {
    id: "raspberry-pi-forums",
    title: "Raspberry Pi Forums",
    subcategory: "Websites & Communities",
    description: "The official community forums, the best place to ask questions and get help.",
    url: "https://forums.raspberrypi.com/",
    icon: "💬",
    models: ["Any"],
    tags: ["community", "help", "official"],
    added: "2026-11-29",
  },
]);
