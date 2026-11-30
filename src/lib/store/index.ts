import { configureStore } from "@reduxjs/toolkit";
import { setupListeners } from "@reduxjs/toolkit/query";
import { cmsApi } from "./api";

export function makeStore() {
  const store = configureStore({
    reducer: { [cmsApi.reducerPath]: cmsApi.reducer },
    middleware: getDefault => getDefault().concat(cmsApi.middleware),
  });
  setupListeners(store.dispatch);
  return store;
}

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore["getState"]>;
export type AppDispatch = AppStore["dispatch"];
