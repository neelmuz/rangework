import { createContext, useContext } from 'react';

export interface UpdateState {
  ready: boolean;
  reload: () => void;
}

export const UpdateContext = createContext<UpdateState>({
  ready: false,
  reload: () => {},
});

export const useUpdate = () => useContext(UpdateContext);
