import {useEffect, useRef} from "react";

type Options = {
  onMessage: (raw: string) => void;
  onDone: () => void;
  onError: () => void;
};

export default function useSSEStream(url: string | null, options: Options) {
  const optRef = useRef(options);
  optRef.current = options;

  useEffect(() => {
    if (!url) return;
    const source = new EventSource(url);
    source.onmessage = (e) => {
      if (e.data === "[DONE]") { source.close(); optRef.current.onDone(); return; }
      optRef.current.onMessage(e.data);
    };
    source.onerror = () => { source.close(); optRef.current.onError(); };
    return () => source.close();
  }, [url]);
}
