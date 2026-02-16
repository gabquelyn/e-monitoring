// 50 important MediaPipe FaceMesh points for smooth rendering
 const IMPORTANT_POINTS = [
  // Nose
  1, 2, 4, 5, 9,
  
  // Eyes
  33, 133, 160, 159, 158, 153, 144, 145, 153, // Left eye
  362, 263, 387, 386, 385, 380, 373, 374, 380, // Right eye
  
  // Eyebrows
  70, 105, 107, 336, 300, 334, // Left & Right eyebrows
  
  // Mouth
  13, 14, 17, 18, 78, 308, 82, 312, 87, 317, 80, 310, // lips
  
  // Jaw / Chin
  152, 172, 149, 148, 176, 400, 378, 379, 397, 365, 364,
  
  // Cheeks / midface
  55, 285, 285, 425, 205, 425
];

export default IMPORTANT_POINTS;

