import { useEffect, useRef } from "react";
import api from "../api/axios";

function useActivityTracker(pageName, pagePath) {
  const startTimeRef = useRef(Date.now());

  useEffect(() => {
    const sendActivity = async (payload) => {
      try {
        await api.post("/users/activity-log/", payload);
      } catch (error) {
        console.warn("Activity tracking failed:", error.response?.data || error);
      }
    };

    startTimeRef.current = Date.now();

    sendActivity({
      action_type: "page_visit",
      action_label: `Visited ${pageName}`,
      page_name: pageName,
      page_path: pagePath || window.location.pathname,
      time_spent_seconds: 0,
    });

    return () => {
      const endTime = Date.now();
      const seconds = Math.max(
        1,
        Math.floor((endTime - startTimeRef.current) / 1000)
      );

      sendActivity({
        action_type: "page_exit",
        action_label: `Left ${pageName}`,
        page_name: pageName,
        page_path: pagePath || window.location.pathname,
        time_spent_seconds: seconds,
      });
    };
  }, [pageName, pagePath]);
}

export default useActivityTracker;