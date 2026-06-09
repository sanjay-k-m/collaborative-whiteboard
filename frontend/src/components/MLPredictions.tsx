import React from 'react';
import { Sparkles } from 'lucide-react';

interface ImagePrediction {
  id: string;
  label: string;
  confidence: number;
  left: number;
  top: number;
  width: number;
  height: number;
}

interface MLPredictionsProps {
  predictions: ImagePrediction[];
}

export const MLPredictions: React.FC<MLPredictionsProps> = ({ predictions }) => {
  return (
    <>
      {predictions.map((pred) => (
        <div
          key={pred.id}
          className="prediction-tag"
          style={{
            left: `${pred.left}px`,
            top: `${pred.top - 32}px`,
          }}
        >
          <Sparkles size={12} className="text-warning" />
          <span>{pred.label}</span>
          {pred.confidence > 0 && (
            <span className="text-success id-green small">({(pred.confidence * 100).toFixed(0)}%)</span>
          )}
        </div>
      ))}
    </>
  );
};

export default MLPredictions;
