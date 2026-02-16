import React, { useState, createContext, useContext } from "react";

const FaceContext = createContext({});
export default function FaceContextProvider({ children }) {
  const [data, setData] = useState({
    tilt: 0, // head tilt left/right
    mouthOpen: false, // talking
    yaw: 0, // left/right rotation (optional)
    pitch: 0, // up/down rotation (optional)
    registered: null, // registered face signature
    currentFace: null,
    loaded: false
  });

  return (
    <FaceContext.Provider value={{ data, setData }}>
      {children}
    </FaceContext.Provider>
  );
}

export const useFace = () => useContext(FaceContext);
