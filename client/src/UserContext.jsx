import {createContext, useCallback, useEffect, useState} from "react";
import axios from "axios";
import PropTypes from "prop-types";

export const UserContext = createContext({});

export function UserContextProvider({children}) {
  const [user,setUserState] = useState(null);
  const [ready,setReady] = useState(false);
  const [profileError,setProfileError] = useState('');
  const setUser = useCallback((nextUser) => {
    setUserState(nextUser);
    setProfileError('');
  }, []);

  useEffect(() => {
    let active = true;
    axios.get('/profile')
      .then(({data}) => {
        if (active) setUser(data && typeof data === 'object' ? data : null);
      })
      .catch((error) => {
        if (!active) return;
        setUser(null);
        if (error.response?.status !== 401) {
          console.error('Failed to check the current session:', error.message);
          setProfileError('Could not verify your session. Refresh the page and try again.');
        }
      })
      .finally(() => {
        if (active) setReady(true);
      });

    return () => {
      active = false;
    };
  }, [setUser]);
  
  return (
    <UserContext.Provider value={{user,setUser,ready,profileError}}>
      {children}
    </UserContext.Provider>
  );
}

UserContextProvider.propTypes = {
  children: PropTypes.node.isRequired,
};