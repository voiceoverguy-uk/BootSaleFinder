import React, { useState, useRef } from 'react';
import { Upload, X, Image as ImageIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface ImageUploadProps {
  maxImages?: number;
  onImagesChange: (images: string[]) => void;
  initialImages?: string[];
  freeImages?: number;
  isPremium?: boolean;
}

export function ImageUpload({ 
  maxImages = 10, 
  onImagesChange,
  initialImages = [],
  freeImages = 2,
  isPremium = false
}: ImageUploadProps) {
  const [images, setImages] = useState<string[]>(initialImages);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Maximum number of images allowed based on premium status
  const actualMaxImages = isPremium ? maxImages : freeImages;

  // Handle file selection
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    
    // Check if adding these files would exceed the limit
    if (images.length + files.length > actualMaxImages) {
      alert(`You can only upload ${actualMaxImages} images${isPremium ? '' : ' with a free account'}.`);
      return;
    }
    
    processFiles(files);
  };

  // Process selected files
  const processFiles = (files: FileList) => {
    const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB limit
    const MAX_ENCODED_SIZE = 1 * 1024 * 1024; // 1MB after encoding
    const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    
    Array.from(files).forEach(file => {
      // Check file type
      if (!ALLOWED_TYPES.includes(file.type)) {
        alert(`File "${file.name}" is not an accepted image format. Please use JPEG, PNG, GIF or WebP.`);
        console.log('Rejected file: unsupported type', file.type);
        return;
      }
      
      // Check file size
      if (file.size > MAX_FILE_SIZE) {
        alert(`Image "${file.name}" (${(file.size / (1024 * 1024)).toFixed(1)}MB) exceeds the 5MB size limit. Please compress your image and try again.`);
        console.log('Rejected file: too large', file.size);
        return;
      }
      
      console.log('Processing image:', file.name, 'Size:', (file.size / 1024).toFixed(2) + 'KB', 'Type:', file.type);
      
      const reader = new FileReader();
      
      reader.onload = (e) => {
        if (e.target?.result) {
          try {
            // Get result as string
            const dataUrl = e.target.result.toString();
            const encodedSize = dataUrl.length;
            
            console.log('Encoded image size:', (encodedSize / 1024).toFixed(2) + 'KB');
            
            // Ensure it's not too large for the database - base64 encoding increases file size
            if (encodedSize > MAX_ENCODED_SIZE) {
              alert(`Image "${file.name}" is too large after processing (${(encodedSize / (1024 * 1024)).toFixed(1)}MB). Try using a smaller image or compressing it further.`);
              return;
            }
            
            const newImages = [...images, dataUrl];
            setImages(newImages);
            onImagesChange(newImages);
            console.log('Image added successfully');
          } catch (error) {
            console.error('Error processing image:', error);
          }
        }
      };
      
      reader.onerror = (error) => {
        console.error('Error reading file:', error);
      };
      
      reader.readAsDataURL(file);
    });
  };

  // Remove an image
  const removeImage = (index: number) => {
    const newImages = [...images];
    newImages.splice(index, 1);
    setImages(newImages);
    onImagesChange(newImages);
  };

  // Handle drag events
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  // Handle drop event
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      // Check if adding these files would exceed the limit
      if (images.length + e.dataTransfer.files.length > actualMaxImages) {
        alert(`You can only upload ${actualMaxImages} images${isPremium ? '' : ' with a free account'}.`);
        return;
      }
      
      processFiles(e.dataTransfer.files);
    }
  };

  return (
    <div className="w-full">
      <div
        className={`border-2 border-dashed rounded-lg p-4 text-center ${
          dragActive ? 'border-primary bg-primary/5' : 'border-gray-300'
        }`}
        onDragEnter={handleDrag}
        onDragOver={handleDrag}
        onDragLeave={handleDrag}
        onDrop={handleDrop}
      >
        {images.length === 0 ? (
          <div className="py-4">
            <div className="flex justify-center mb-2">
              <Upload className="h-10 w-10 text-gray-400" />
            </div>
            <p className="text-sm text-gray-600 mb-1">
              Drag and drop images, or click to select
            </p>
            <p className="text-xs text-gray-500">
              {isPremium 
                ? `Upload up to ${maxImages} images (max 5MB each)` 
                : `Upload up to ${freeImages} images (upgrade to premium for ${maxImages})`}
            </p>
            <p className="text-xs text-gray-400 mt-1">
              Supported formats: JPEG, PNG, GIF, WebP
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 mb-4">
              {images.map((src, index) => (
                <div key={index} className="relative h-24 bg-gray-100 rounded overflow-hidden">
                  <img 
                    src={src} 
                    alt={`Uploaded image ${index + 1}`} 
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => removeImage(index)}
                    className="absolute top-1 right-1 bg-white rounded-full p-1 shadow-sm hover:bg-gray-200"
                  >
                    <X className="h-4 w-4 text-gray-700" />
                  </button>
                </div>
              ))}
              {images.length < actualMaxImages && (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="h-24 flex flex-col items-center justify-center border-2 border-dashed border-gray-300 rounded hover:border-gray-400 bg-gray-50"
                >
                  <ImageIcon className="h-8 w-8 text-gray-400 mb-1" />
                  <span className="text-xs text-gray-500">Add More</span>
                </button>
              )}
            </div>
            <div className="text-xs text-gray-500">
              <p>
                {images.length} of {actualMaxImages} images 
                {!isPremium && images.length >= freeImages && (
                  <span className="ml-1 text-amber-600">
                    (Upgrade to premium for more)
                  </span>
                )}
              </p>
              <p className="text-gray-400 mt-1">
                Supported formats: JPEG, PNG, GIF, WebP (max 5MB each)
              </p>
            </div>
          </>
        )}
        
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/*"
          className="hidden"
          onChange={handleFileChange}
          onClick={(e) => {
            // Reset file input value to allow selecting the same file again
            (e.target as HTMLInputElement).value = '';
          }}
        />
        
        {images.length === 0 && (
          <Button
            type="button"
            variant="outline"
            className="mt-2"
            onClick={() => fileInputRef.current?.click()}
          >
            Select Images
          </Button>
        )}
      </div>
    </div>
  );
}