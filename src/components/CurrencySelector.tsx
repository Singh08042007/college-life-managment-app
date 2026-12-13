import React from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { CURRENCIES } from '@/lib/currency';

interface CurrencySelectorProps {
  currency: string;
  onCurrencyChange: (currency: string) => void;
}

const CurrencySelector: React.FC<CurrencySelectorProps> = ({ currency, onCurrencyChange }) => {
  const selectedCurrency = CURRENCIES.find((c) => c.code === currency) || CURRENCIES[0];

  return (
    <div className="flex items-center space-x-2">
      <Badge variant="outline" className="font-medium">
        {selectedCurrency.symbol}
      </Badge>
      <Select value={currency} onValueChange={onCurrencyChange}>
        <SelectTrigger className="w-28 sm:w-32 h-9">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {CURRENCIES.map((curr) => (
            <SelectItem key={curr.code} value={curr.code}>
              <div className="flex items-center space-x-2">
                <span className="font-medium">{curr.symbol}</span>
                <span>{curr.code}</span>
              </div>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
};

export default CurrencySelector;
