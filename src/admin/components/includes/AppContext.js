import { createContext, useCallback, useMemo, useRef, useState } from 'react';

export const AppContext = createContext();

export const AppProvider = ({ children }) => {
  const [refreshKey, setRefreshKey] = useState(0);
  const [prepareReports, setPrepareReports] = useState([]);
  const [resetQuery, setResetQuery] = useState(false); // New state to check if reset

  /*
  * This function is used to trigger the refresh of the page
  const triggerRefresh = () => {
      setRefreshKey(prevKey => prevKey + 1);
  };
  */
  // Cooldown lives in a ref so the callbacks below keep a stable identity —
  // consumers memoized on triggerRefresh would otherwise re-render on every save.
  const isWaitingRef = useRef(false);

  const triggerRefresh = useCallback(() => {
    if (!isWaitingRef.current) {
      isWaitingRef.current = true;
      setRefreshKey(prevKey => prevKey + 1);

      setTimeout(() => {
        isWaitingRef.current = false;
      }, 2000);
    }
  }, []);

  const triggerRefPrepareReports = useCallback((reports) => {
    setPrepareReports(reports);
  }, []);

  const triggerResetQuery = useCallback(() => {
    setResetQuery(true);
    setTimeout(() => {
      setResetQuery(false);
    }, 5000); // Reset after 5 seconds
  }, []);

  const value = useMemo(
    () => ({ refreshKey, triggerRefresh, prepareReports, triggerRefPrepareReports, resetQuery, triggerResetQuery }),
    [refreshKey, triggerRefresh, prepareReports, triggerRefPrepareReports, resetQuery, triggerResetQuery]
  );

  return (
    <AppContext.Provider value={value}>
      {children}
    </AppContext.Provider>
  );
};
