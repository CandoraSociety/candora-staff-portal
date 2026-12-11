import { createContext, useContext } from 'react';

export const GiftShopCheckinDeskContext = createContext(null);

export default function useGiftShopCheckinDesk() {
  return useContext(GiftShopCheckinDeskContext);
}