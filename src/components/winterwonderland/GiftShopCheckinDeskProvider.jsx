import { useEffect } from 'react';
import { GiftShopCheckinDeskContext } from '@/lib/giftShopCheckinDeskContext';
import useGiftShopCheckinDeskController from '@/lib/useGiftShopCheckinDeskController';
import { useToast } from '@/components/ui/use-toast';

export default function GiftShopCheckinDeskProvider({ children }) {
  const desk = useGiftShopCheckinDeskController();
  const { toast } = useToast();
  useEffect(() => {
    if (desk.error) toast({
      title: 'Kids Gift Shop label printing', description: desk.error,
      variant: 'destructive', duration: 12000,
    });
  }, [desk.error, toast]);
  return <GiftShopCheckinDeskContext.Provider value={desk}>{children}</GiftShopCheckinDeskContext.Provider>;
}