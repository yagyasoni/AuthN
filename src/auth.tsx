import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { api, restoreSession } from "./api";
import { clearSession, getUser, onSessionChange, saveSession } from "./session";
import type { Session, User } from "./types";

// Three states, not two.
//
// Most tutorials write `user ? <Page/> : <Login/>`, which flashes the login
// screen at a signed-in user on every reload — because for the ~200ms it takes
// to restore the session, `user` is null. "I don't know yet" is a real state
// and it needs its own branch.
type Status = "loading" | "signedIn" | "signedOut";

type AuthContextValue = {
  status: Status;
  user: User | null;
  signIn: (session: Session) => void;
  signOut: () => void;
};

const AuthContext = createContext<AuthContextValue>({
  status: "loading",
  user: null,
  signIn: () => {},
  signOut: () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(getUser());
  const [loading, setLoading] = useState(true);

  // On boot, ask the server whether the refresh cookie is still good.
  useEffect(() => {
    restoreSession().finally(() => setLoading(false));
  }, []);

  // api.ts can end the session on its own (a 401 it couldn't recover from).
  // This keeps the UI in step with that.
  useEffect(() => onSessionChange(() => setUser(getUser())), []);

  const signIn = (session: Session) => {
    saveSession(session);
    setUser(session.user);
  };

  const signOut = () => {
    // Clear locally first. If the network is down the user still gets signed
    // out of this device, which is what they asked for. Telling the server is
    // best effort.
    clearSession();
    setUser(null);
    api.logout().catch(() => {});
  };

  const status: Status = loading ? "loading" : user ? "signedIn" : "signedOut";

  return (
    <AuthContext value={{ status, user, signIn, signOut }}>
      {children}
    </AuthContext>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
