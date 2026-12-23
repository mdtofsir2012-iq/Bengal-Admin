"use client";

import React, { useEffect, useState } from "react";
import { Mail } from "lucide-react";
import { auth, db } from "@/lib/firebase";
// @ts-ignore
import { collection, query, where, onSnapshot } from "firebase/firestore";
import { useRouter } from "next/navigation";
import ImageProfileIconView, {
  isValidImageUrl,
  isVideoUrl,
  formatGooglePhotoUrl,
  isPinterestPinPageUrl,
  resolvePinterestPinUrl,
} from "@/lib/Account_Avatar";

export default function ProfileScreen() {
  const router = useRouter();
  const [userProfile, setUserProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isProfileViewOpen, setIsProfileViewOpen] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const [useRawFallback, setUseRawFallback] = useState(false);
  const [resolvedPhotoURL, setResolvedPhotoURL] = useState<string>("");
  const [isResolvingPin, setIsResolvingPin] = useState(false);

  useEffect(() => {
    setAvatarError(false);
    setUseRawFallback(false);
    if (userProfile?.photoURL && isPinterestPinPageUrl(userProfile.photoURL)) {
      setIsResolvingPin(true);
      let isMounted = true;
      resolvePinterestPinUrl(userProfile.photoURL).then((directUrl) => {
        if (isMounted) {
          if (directUrl) setResolvedPhotoURL(directUrl);
          else setResolvedPhotoURL(userProfile.photoURL);
          setIsResolvingPin(false);
        }
      });
      return () => {
        isMounted = false;
      };
    } else {
      setIsResolvingPin(false);
      setResolvedPhotoURL(userProfile?.photoURL || "");
    }
  }, [userProfile?.photoURL]);

  useEffect(() => {
    setAvatarError(false);
    setUseRawFallback(false);
  }, [resolvedPhotoURL]);

  useEffect(() => {
    let unsubUserDoc: (() => void) | null = null;

    const unsubscribe = auth.onAuthStateChanged(async (currentUser) => {
      if (currentUser) {
        try {
          const q = query(collection(db, "users"), where("uid", "==", currentUser.uid));

          unsubUserDoc = onSnapshot(q, (snapshot: any) => {
            if (!snapshot.empty) {
              const userDoc = snapshot.docs[0];
              const data = userDoc.data();
              const candidates = [
                data.photoURL,
                data.photoUrl,
                data.photo_url,
                data.photo,
                data.avatar,
                data.image,
                data.profileImage,
                data.profile_image,
                data.userImage,
                currentUser.photoURL,
              ];
              const photo = candidates.find((c) => isValidImageUrl(c)) || "";

              setUserProfile({
                docId: userDoc.id,
                name: data.name || currentUser.displayName || currentUser.email?.split("@")[0] || "",
                email: data.email || currentUser.email || "",
                username: data.username || currentUser.email?.split("@")[0] || "",
                photoURL: photo || currentUser.photoURL || "",
                uid: currentUser.uid,
                emailVerified: currentUser.emailVerified,
                creationTime: currentUser.metadata.creationTime || "N/A",
                lastSignInTime: currentUser.metadata.lastSignInTime || "N/A",
              });
            } else {
              setUserProfile({
                name: currentUser.displayName || currentUser.email?.split("@")[0] || "",
                email: currentUser.email || "",
                username: currentUser.email?.split("@")[0] || "",
                photoURL: currentUser.photoURL || "",
                uid: currentUser.uid,
                emailVerified: currentUser.emailVerified,
                creationTime: currentUser.metadata.creationTime || "N/A",
                lastSignInTime: currentUser.metadata.lastSignInTime || "N/A",
              });
            }
            setLoading(false);
          }, (err: any) => {
            console.error("Error watching user profile:", err);
            setLoading(false);
          });
        } catch (e) {
          setUserProfile({
            name: currentUser.displayName || currentUser.email?.split("@")[0] || "",
            email: currentUser.email || "",
            username: currentUser.email?.split("@")[0] || "",
            photoURL: currentUser.photoURL || "",
            uid: currentUser.uid,
            emailVerified: currentUser.emailVerified,
            creationTime: currentUser.metadata.creationTime || "N/A",
            lastSignInTime: currentUser.metadata.lastSignInTime || "N/A",
          });
          setLoading(false);
        }
      } else {
        router.replace("/features");
      }
    });

    return () => {
      unsubscribe();
      if (unsubUserDoc) unsubUserDoc();
    };
  }, []);

  const formatDate = (creationTimeString: string) => {
    if (!creationTimeString || creationTimeString === "N/A") return "N/A";
    try {
      const date = new Date(creationTimeString);
      return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
    } catch {
      return creationTimeString;
    }
  };



  if (loading || !userProfile) {
    return (
      <div className="flex items-center justify-center py-20 text-zinc-400">
        Loading Profile...
      </div>
    );
  }

  const displayPhoto = isResolvingPin ? "" : (resolvedPhotoURL || userProfile?.photoURL);

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between border-b border-zinc-800 pb-6">
        <div className="flex items-center gap-3">
          <h1 className="text-3xl font-extrabold tracking-tight text-white">
            My Profile
          </h1>
        </div>
      </div>

      <div className="bg-zinc-900/60 border border-zinc-800 rounded-md p-8 space-y-8">
        <div className="flex flex-col sm:flex-row items-center gap-6">
          <div className="relative group cursor-pointer" onClick={() => setIsProfileViewOpen(true)}>
            {isResolvingPin ? (
              <div className="w-24 h-24 rounded-full bg-zinc-800/80 border-2 border-[#1D4ED8] flex items-center justify-center animate-pulse shadow-lg">
                <div className="w-12 h-12 rounded-full bg-zinc-700/60" />
              </div>
            ) : !avatarError && isValidImageUrl(displayPhoto) ? (
              isVideoUrl(displayPhoto) ? (
                <video
                  src={displayPhoto}
                  autoPlay
                  loop
                  muted
                  playsInline
                  title="Click to view video"
                  onError={() => setAvatarError(true)}
                  className="w-24 h-24 rounded-full object-cover border-2 border-[#1D4ED8] shadow-lg pointer-events-none"
                />
              ) : (
                <img
                  src={useRawFallback ? displayPhoto : formatGooglePhotoUrl(displayPhoto)}
                  alt={userProfile?.name || "User"}
                  title="Click to view full icon"
                  referrerPolicy="no-referrer"
                  onError={() => {
                    if (!useRawFallback && formatGooglePhotoUrl(displayPhoto) !== displayPhoto) {
                      setUseRawFallback(true);
                    } else {
                      setAvatarError(true);
                    }
                  }}
                  className="w-24 h-24 rounded-full object-cover border-2 border-[#1D4ED8] shadow-lg"
                />
              )
            ) : (
              <div
                title="Click to view full icon"
                className="w-24 h-24 rounded-full bg-zinc-800 border-2 border-[#1D4ED8] flex items-center justify-center text-white text-3xl font-bold select-none shadow-lg"
              >
                {(userProfile?.name?.[0] || userProfile?.username?.[0] || "U").toUpperCase()}
              </div>
            )}
          </div>

          <div className="space-y-2 text-center sm:text-left flex-1">
            <h2 className="text-2xl font-bold text-white">{userProfile?.name}</h2>
            {userProfile?.username && (
              <p className="text-xs font-mono text-zinc-400">@{userProfile.username}</p>
            )}
            <p className="text-sm text-zinc-400 flex items-center justify-center sm:justify-start gap-2">
              <Mail className="w-4 h-4 text-zinc-500" /> {userProfile?.email}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-6 border-t border-zinc-800">
          <div className="space-y-1 bg-zinc-950/50 p-4 rounded-md border border-zinc-800/60">
            <span className="text-xs text-zinc-500 uppercase tracking-wider font-semibold">
              Account Created
            </span>
            <p className="text-sm text-zinc-300 font-medium">
              {formatDate(userProfile?.creationTime)}
            </p>
          </div>

          <div className="space-y-1 bg-zinc-950/50 p-4 rounded-md border border-zinc-800/60">
            <span className="text-xs text-zinc-500 uppercase tracking-wider font-semibold">
              Sign-in Provider
            </span>
            <div className="flex items-center gap-2 pt-1">
              <svg className="w-4 h-4" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17z"/>
                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.19v3.15C3.17 21.3 7.23 24 12 24z"/>
                <path fill="#FBBC05" d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.19C.43 8.1 0 9.99 0 12s.43 3.9 1.19 5.42l4.09-3.15z"/>
                <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.23 0 3.17 2.7 1.19 6.58l4.09 3.15c.95-2.83 3.6-4.98 6.72-4.98z"/>
              </svg>
              <span className="text-sm text-white font-medium">Google</span>
            </div>
          </div>
        </div>
      </div>

      {/* Profile Image View Modal */}
      <ImageProfileIconView
        isOpen={isProfileViewOpen}
        onClose={() => setIsProfileViewOpen(false)}
        photoURL={displayPhoto}
        name={userProfile?.name}
        username={userProfile?.username}
      />
    </div>
  );
}
