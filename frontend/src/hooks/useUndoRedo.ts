import { useState, useRef, useCallback } from 'react';
import { fabric } from 'fabric';

export const useUndoRedo = () => {
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  
  const historyRef = useRef<string[]>([]);
  const indexRef = useRef<number>(-1);
  const isOperatingRef = useRef<boolean>(false);

  const saveState = useCallback((canvas: fabric.Canvas) => {
    if (isOperatingRef.current) return;
    
    const json = JSON.stringify(canvas.toJSON());
    
    // If we performed drawing actions after undoing, truncate the future history
    if (indexRef.current < historyRef.current.length - 1) {
      historyRef.current = historyRef.current.slice(0, indexRef.current + 1);
    }
    
    historyRef.current.push(json);
    indexRef.current = historyRef.current.length - 1;
    
    setCanUndo(indexRef.current > 0);
    setCanRedo(false);
  }, []);

  const initHistory = useCallback((canvas: fabric.Canvas) => {
    const json = JSON.stringify(canvas.toJSON());
    historyRef.current = [json];
    indexRef.current = 0;
    setCanUndo(false);
    setCanRedo(false);
  }, []);

  const undo = useCallback((canvas: fabric.Canvas, onSync?: (state: any) => void) => {
    if (indexRef.current > 0 && !isOperatingRef.current) {
      isOperatingRef.current = true;
      indexRef.current -= 1;
      const state = historyRef.current[indexRef.current];
      
      canvas.loadFromJSON(state, () => {
        canvas.renderAll();
        isOperatingRef.current = false;
        setCanUndo(indexRef.current > 0);
        setCanRedo(indexRef.current < historyRef.current.length - 1);
        if (onSync) {
          onSync(JSON.parse(state));
        }
      });
    }
  }, []);

  const redo = useCallback((canvas: fabric.Canvas, onSync?: (state: any) => void) => {
    if (indexRef.current < historyRef.current.length - 1 && !isOperatingRef.current) {
      isOperatingRef.current = true;
      indexRef.current += 1;
      const state = historyRef.current[indexRef.current];
      
      canvas.loadFromJSON(state, () => {
        canvas.renderAll();
        isOperatingRef.current = false;
        setCanUndo(indexRef.current > 0);
        setCanRedo(indexRef.current < historyRef.current.length - 1);
        if (onSync) {
          onSync(JSON.parse(state));
        }
      });
    }
  }, []);

  const clearHistory = useCallback(() => {
    historyRef.current = [];
    indexRef.current = -1;
    setCanUndo(false);
    setCanRedo(false);
  }, []);

  return {
    saveState,
    initHistory,
    undo,
    redo,
    clearHistory,
    canUndo,
    canRedo,
    isOperatingRef
  };
};
