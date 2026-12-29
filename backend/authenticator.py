import mediapipe as mp
from mediapipe.tasks import python as mp_python
from mediapipe.tasks.python import vision
import cv2
import asyncio
import os
import base64
import numpy as np
import urllib.request

class FaceAuthenticator:
    # MediaPipe Face Landmarker model URL
    MODEL_URL = "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task"
    MODEL_PATH = os.path.join(os.path.dirname(__file__), "face_landmarker.task")
    
    def __init__(self, reference_image_path="reference.jpg", on_status_change=None, on_frame=None):
        """
        :param reference_image_path: Path to the user's reference photo.
        :param on_status_change: Async callback(is_authenticated: bool).
        :param on_frame: Async callback(frame_data_b64: str) to send frames to frontend.
        """
        self.reference_image_path = reference_image_path
        self.on_status_change = on_status_change
        self.on_frame = on_frame
        
        self.authenticated = False
        self.running = False
        self.reference_landmarks = None
        self.landmarker = None

        self._ensure_model()
        self._init_landmarker()
        self._load_reference()

    def _ensure_model(self):
        """Download the MediaPipe Face Landmarker model if not present."""
        if not os.path.exists(self.MODEL_PATH):
            print(f"[AUTH] Downloading Face Landmarker model...")
            try:
                urllib.request.urlretrieve(self.MODEL_URL, self.MODEL_PATH)
                print(f"[AUTH] [OK] Model downloaded to {self.MODEL_PATH}")
            except Exception as e:
                print(f"[AUTH] [ERR] Failed to download model: {e}")

    def _init_landmarker(self):
        """Initialize the MediaPipe Face Landmarker."""
        if not os.path.exists(self.MODEL_PATH):
            print("[AUTH] [ERR] Face Landmarker model not found. Cannot initialize.")
            return
        
        try:
            base_options = mp_python.BaseOptions(model_asset_path=self.MODEL_PATH)
            options = vision.FaceLandmarkerOptions(
                base_options=base_options,
                output_face_blendshapes=False,
                output_facial_transformation_matrixes=False,
                num_faces=1
            )
            self.landmarker = vision.FaceLandmarker.create_from_options(options)
            print("[AUTH] [OK] Face Landmarker initialized.")
        except Exception as e:
            print(f"[AUTH] [ERR] Failed to initialize Face Landmarker: {e}")

    def _extract_landmarks(self, image_rgb):
        """
        Extract normalized face landmarks from an RGB image.
        Returns a flattened numpy array of (x, y, z) coordinates, or None if no face found.
        """
        if self.landmarker is None:
            return None
        
        try:
            mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=image_rgb)
            result = self.landmarker.detect(mp_image)
            
            if result.face_landmarks and len(result.face_landmarks) > 0:
                landmarks = result.face_landmarks[0]
                # Convert to numpy array of (x, y, z) coordinates
                coords = np.array([[lm.x, lm.y, lm.z] for lm in landmarks], dtype=np.float32)
                return coords.flatten()
            return None
        except Exception as e:
            print(f"[AUTH] [ERR] Landmark extraction failed: {e}")
            return None

    def _compare_landmarks(self, landmarks1, landmarks2, threshold=0.04):
        """
        Compare two face landmark vectors using centroid-centered, scale-normalized cosine similarity.
        Returns True if similarity is above (1 - threshold).
        """
        if landmarks1 is None or landmarks2 is None:
            return False

        # Center and normalize per-face geometry so position/distance in frame doesn't inflate similarity
        pts1 = landmarks1.reshape(-1, 3)
        pts2 = landmarks2.reshape(-1, 3)
        vec1 = (pts1 - np.mean(pts1, axis=0)).flatten()
        vec2 = (pts2 - np.mean(pts2, axis=0)).flatten()

        norm1 = np.linalg.norm(vec1)
        norm2 = np.linalg.norm(vec2)
        if norm1 == 0 or norm2 == 0:
            return False

        similarity = float(np.dot(vec1, vec2) / (norm1 * norm2))
        is_match = similarity > (1 - threshold)
        if is_match:
            print(f"[AUTH] Face match! Similarity: {similarity:.4f}")
        return is_match

    def _load_reference(self):
        if not os.path.exists(self.reference_image_path):
            print(f"[AUTH] [WARN] Reference file not found at {self.reference_image_path}. Authentication will fail.")
            return

        try:
            print("[AUTH] Loading reference image...")
            img_bgr = cv2.imread(self.reference_image_path)
            if img_bgr is None:
                print(f"[AUTH] [ERR] Failed to read image file: {self.reference_image_path}")
                return
            
            # Convert to RGB
            image_rgb = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2RGB)
            
            self.reference_landmarks = self._extract_landmarks(image_rgb)
            
            if self.reference_landmarks is not None:
                print("[AUTH] [OK] Reference face landmarks extracted successfully.")
            else:
                print("[AUTH] [ERR] No face found in reference image.")
        except Exception as e:
            print(f"[AUTH] [ERR] Error loading reference: {e}")

    async def start_authentication_loop(self):
        if self.authenticated:
            print("[AUTH] Already authenticated.")
            if self.on_status_change:
                await self.on_status_change(True)
            return

        if self.reference_landmarks is None:
             print("[AUTH] [ERR] Cannot start auth loop: No reference landmarks.")
             return

        self.running = True
        print("[AUTH] Starting camera for authentication...")
        
        # Capture the current (main) event loop
        loop = asyncio.get_running_loop()
        
        # Use a separate thread for blocking camera/CV operations
        await asyncio.to_thread(self._run_cv_loop, loop)

        print("[AUTH] Authentication loop finished.")
    
    def stop(self):
        print("[AUTH] Stopping authentication loop...")
        self.running = False

    def _run_cv_loop(self, loop):
        def try_open_camera(index):
            print(f"[AUTH] Trying to open camera with index {index}...")
            cap = cv2.VideoCapture(index, cv2.CAP_AVFOUNDATION)
            if not cap.isOpened():
                print(f"[AUTH] [ERR] Could not open video device {index}.")
                return None
            
            ret, frame = cap.read()
            if not ret:
                 print(f"[AUTH] [ERR] Opened device {index} but failed to read first frame.")
                 cap.release()
                 return None
            
            print(f"[AUTH] [OK] Successfully opened and read from device {index}.")
            return cap

        video_capture = try_open_camera(0)
        
        if video_capture is None:
             print("[AUTH] Device 0 failed. Trying device 1...")
             video_capture = try_open_camera(1)

        if video_capture is None:
             print("[AUTH] [ERR] All camera attempts failed. Authentication cannot proceed.")
             self.running = False
             return

        process_this_frame = True
        consecutive_matches = 0
        required_matches = 5
        prev_landmarks = None

        while self.running and not self.authenticated:
            ret, frame = video_capture.read()
            if not ret:
                print("[AUTH] [ERR] Failed to read frame from camera loop.")
                break
            
            # Convert BGR to RGB
            rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            
            # Process every other frame for performance
            if process_this_frame:
                current_landmarks = self._extract_landmarks(rgb_frame)
                
                if self._compare_landmarks(self.reference_landmarks, current_landmarks):
                    # Basic liveness/anti-static-frame guard: require slight frame-to-frame micro-motion
                    if prev_landmarks is not None and np.allclose(current_landmarks, prev_landmarks, atol=1e-6):
                        consecutive_matches = 0
                    else:
                        consecutive_matches += 1
                    prev_landmarks = current_landmarks
                    if consecutive_matches >= required_matches:
                        self.authenticated = True
                        print("[AUTH] [OPEN] FACE RECOGNIZED! Access Granted.")
                        if self.on_status_change:
                            asyncio.run_coroutine_threadsafe(self.on_status_change(True), loop)
                        self.running = False
                        break
                else:
                    consecutive_matches = 0
                    prev_landmarks = None

            process_this_frame = not process_this_frame

            # Send frame to frontend if callback exists
            if self.on_frame:
                small_frame = cv2.resize(frame, (0, 0), fx=0.5, fy=0.5)
                _, buffer = cv2.imencode('.jpg', small_frame)
                b64_str = base64.b64encode(buffer).decode('utf-8')
                
                asyncio.run_coroutine_threadsafe(self.on_frame(b64_str), loop)

        video_capture.release()
