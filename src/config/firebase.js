import { initializeApp } from "firebase/app";
import { getAuth, GithubAuthProvider } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyCtcxBWS0yehyUMWPwwoRdlBFgiJEpiVOM",
  authDomain: "fri-course.firebaseapp.com",
  projectId: "fri-course",
  storageBucket: "fri-course.firebasestorage.app",
  messagingSenderId: "980129363306",
  appId: "1:980129363306:web:0ac312fa462eabdcaa2113"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const githubProvider = new GithubAuthProvider();
