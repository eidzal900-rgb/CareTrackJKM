import { initializeApp } from "firebase/app";
import { getDatabase } from "firebase/database";

const firebaseConfig = {
  apiKey: "AIzaSyB-3vOQgC0IjIjwEctBMTIRG8OUanEkrOE",
  authDomain: "smart-elderly-care-syste-63fc2.firebaseapp.com",
  databaseURL: "https://smart-elderly-care-syste-63fc2-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "smart-elderly-care-syste-63fc2",
};

const app = initializeApp(firebaseConfig);

export const db = getDatabase(app);