import { createContext, useContext, useEffect, useState } from "react";
import { io } from "socket.io-client";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuth } from "./AuthContext";

const SocketContext = createContext(null);

export const SocketProvider = ({ children }) => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!user || !user.phoneVerified) {
      setSocket((prev) => {
        if (prev) prev.disconnect();
        return null;
      });
      setConnected(false);
      return;
    }

    const socketUrl = import.meta.env.VITE_SOCKET_URL || "http://localhost:5511";
    const s = io(socketUrl, {
      withCredentials: true,
      transports: ["websocket", "polling"],
    });

    s.on("connect", () => setConnected(true));
    s.on("disconnect", () => setConnected(false));

    s.on("notification:new", ({ notification }) => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      queryClient.invalidateQueries({ queryKey: ["notifications-unread"] });
      queryClient.invalidateQueries({ queryKey: ["donor-stats"] });
      if (notification?.title) {
        toast.info(notification.title, {
          description: notification.body,
        });
      }
    });

    s.on("request:accepted", ({ donor }) => {
      queryClient.invalidateQueries({ queryKey: ["my-requests"] });
      queryClient.invalidateQueries({ queryKey: ["chats"] });
      if (donor?.name) {
        toast.success(`${donor.name} (${donor.bloodGroup}) accepted your request!`);
      }
    });

    s.on("request:updated", () => {
      queryClient.invalidateQueries({ queryKey: ["my-requests"] });
      queryClient.invalidateQueries({ queryKey: ["request-detail"] });
      queryClient.invalidateQueries({ queryKey: ["donor-stats"] });
      queryClient.invalidateQueries({ queryKey: ["donor-history"] });
    });

    s.on("message:new", () => {
      queryClient.invalidateQueries({ queryKey: ["chats"] });
    });

    setSocket(s);

    return () => {
      s.disconnect();
      setConnected(false);
    };
  }, [user?._id, user?.id, user?.phoneVerified, queryClient]);

  return (
    <SocketContext.Provider value={{ socket, connected }}>
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () => {
  const ctx = useContext(SocketContext);
  if (!ctx) throw new Error("useSocket must be used inside SocketProvider");
  return ctx;
};
