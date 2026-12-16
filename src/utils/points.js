// 50 important MediaPipe FaceMesh points for smooth rendering
 const IMPORTANT_POINTS = [
  // Nose
  1, 2, 4, 5, 9,
  // Left eye
  33, 133, 160, 159, 158, 153, 144, 145,
  // Right eye
  362, 263, 387, 386, 385, 380, 373, 374,
  // Eyebrows
  70, 105, 107, 336, 300, 334,
  // Mouth
  13, 14, 17, 78, 308, 82, 312, 87, 317, 80, 310,
  // Jaw / Chin
  152, 172, 149, 148, 176, 400, 378, 379,
  // Cheeks
  55, 285, 205, 425,
  // Iris (refined landmarks — gaze)
  468, 469, 470, 471, 472, // left iris
  473, 474, 475, 476, 477, // right iris
];

export default IMPORTANT_POINTS;

