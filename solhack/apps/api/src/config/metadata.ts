export type Tier = 1 | 2 | 3 | 4; // 1 bronze, 2 silver, 3 gold, 4 legend

export type SeasonLabel = string; // e.g. "S1-2025H1" or "S2-2025H2"

// Map of season label -> tier -> metadata URI
// Fill in the URIs after uploading JSON to IPFS/Arweave.
export const METADATA_URIS: Record<SeasonLabel, Partial<Record<Tier, string>>> = {
  // Example (replace with your season label and URIs):
  // 'S1-2025H2': {
  //   1: 'ipfs://<bronze_json_cid>',
  //   2: 'ipfs://<silver_json_cid>',
  //   3: 'ipfs://<gold_json_cid>',
  //   4: 'ipfs://<legend_json_cid>'
  // }
};

export function getMetadataUriFor(season: SeasonLabel, tier: Tier): string | undefined {
  const seasonMap = METADATA_URIS[season];
  return seasonMap ? seasonMap[tier] : undefined;
}





