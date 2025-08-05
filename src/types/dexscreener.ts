export interface TokenLink {
  label?: string;
  type?: string;
  url: string;
}

export interface TokenProfile {
  url: string;
  chainId: string;
  tokenAddress: string;
  icon?: string;
  header?: string;
  openGraph?: string;
  description?: string;
  links?: TokenLink[];
}

export interface TokenInfo {
  address: string;
  name: string;
  symbol: string;
}

export interface TokenWebsite {
  label: string;
  url: string;
}

export interface TokenSocial {
  type: string;
  url: string;
}

export interface TokenInfoDetails {
  imageUrl?: string;
  header?: string;
  openGraph?: string;
  websites?: TokenWebsite[];
  socials?: TokenSocial[];
}

export interface PairInfo {
  chainId: string;
  dexId: string;
  url: string;
  pairAddress: string;
  baseToken: TokenInfo;
  quoteToken: TokenInfo;
  priceNative: string;
  priceUsd?: string;
  txns: {
    m5: { buys: number; sells: number };
    h1: { buys: number; sells: number };
    h6: { buys: number; sells: number };
    h24: { buys: number; sells: number };
  };
  volume: {
    h24: number;
    h6: number;
    h1: number;
    m5: number;
  };
  priceChange: {
    m5: number;
    h1: number;
    h6: number;
    h24: number;
  };
  liquidity?: {
    usd?: number;
    base: number;
    quote: number;
  };
  fdv?: number;
  marketCap?: number;
  pairCreatedAt?: number;
  info?: TokenInfoDetails;
}

export interface TokenProfilesResponse {
  profiles: TokenProfile[];
}

export interface TokenPairsResponse {
  pairs: PairInfo[];
}

export interface LiquidityAlert {
  pairAddress: string;
  baseToken: TokenInfo;
  quoteToken: TokenInfo;
  previousLiquidity: number;
  currentLiquidity: number;
  growthPercentage: number;
  timestamp: number;
  chainId: string;
  dexId: string;
  profile?: TokenProfile;
  lastThreeLiquidityValues?: number[];
}
