import {useEffect, useState} from "react";
import {useNavigate, useSearchParams} from "react-router-dom";
import {exchangeCodeForToken, saveAuthToStorage} from "~/context/SpotifyAuthContext";

export default function Callback() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const code = searchParams.get("code");
    const err = searchParams.get("error");

    if (err || !code) {
      setError(err || "No authorization code received");
      return;
    }

    exchangeCodeForToken(code)
      .then((auth) => {
        saveAuthToStorage(auth);
        navigate("/", {replace: true});
      })
      .catch((e: Error) => {
        setError(e.message || "Authentication failed");
      });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (error) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center p-4">
        <div className="text-center">
          <p className="text-red-400 text-sm mb-4">{error}</p>
          <a href="/" className="text-green-400 text-sm hover:underline">Go home</a>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black flex items-center justify-center">
      <div className="w-6 h-6 border-2 border-gray-700 border-t-green-500 rounded-full animate-spin" />
    </div>
  );
}
