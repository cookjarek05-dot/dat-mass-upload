// ============================================================================
// YOUR POSTING RULES. This is the only part you should ever need to change.
// ============================================================================
const RULES = {
  // Posted city swaps: "what the TMS says": "what DAT should say"
  swaps: {
    "Locust Grove, GA": "Atlanta, GA",
    "Northlake, IL": "Chicago, IL",
    "West Jefferson, OH": "Columbus, OH",
    "Perris, CA": "Riverside, CA",
    "Sparrows Point, MD": "Baltimore, MD",
    "Perth Amboy, NJ": "Newark, NJ",
    "Luckey, OH": "Toledo, OH",
    "Lockport, IL": "Joliet, IL",
    "Olathe, KS": "Topeka, KS",
    "Olive Branch, MS": "Memphis, TN",
    "Monroe, OH": "Cincinnati, OH",
    "North Las Vegas, NV": "Las Vegas, NV",
  },
  // Lanes that never get posted. "Decatur" with no state means any Decatur.
  skip: [["Lockport, IL", "Decatur"]],
  length: "53",
  weight: "35000",
  size: "Full",
  privateNetwork: "no",
  datLoadboard: "yes",
  contact: "primary phone",
};
