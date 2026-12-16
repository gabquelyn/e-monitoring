const lerp = (start, end, alpha) => {
  return start + (end - start) * alpha;
};

export default lerp;