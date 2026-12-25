import { useState } from 'react';

/** The 38 districts: English name, Tamil name, approximate headquarters position. */
export const DISTRICTS: [string, string, number, number][] = [
  ['Ariyalur','அரியலூர்',11.14,79.08],['Chengalpattu','செங்கல்பட்டு',12.69,79.98],['Chennai','சென்னை',13.08,80.27],['Coimbatore','கோயம்புத்தூர்',11.02,76.96],
  ['Cuddalore','கடலூர்',11.75,79.77],['Dharmapuri','தருமபுரி',12.13,78.16],['Dindigul','திண்டுக்கல்',10.37,77.98],['Erode','ஈரோடு',11.34,77.72],
  ['Kallakurichi','கள்ளக்குறிச்சி',11.74,78.96],['Kancheepuram','காஞ்சிபுரம்',12.83,79.70],['Kanniyakumari','கன்னியாகுமரி',8.18,77.43],['Karur','கரூர்',10.96,78.08],
  ['Krishnagiri','கிருஷ்ணகிரி',12.52,78.21],['Madurai','மதுரை',9.93,78.12],['Mayiladuthurai','மயிலாடுதுறை',11.10,79.65],['Nagapattinam','நாகப்பட்டினம்',10.77,79.84],
  ['Namakkal','நாமக்கல்',11.22,78.17],['Nilgiris','நீலகிரி',11.41,76.70],['Perambalur','பெரம்பலூர்',11.23,78.88],['Pudukkottai','புதுக்கோட்டை',10.38,78.82],
  ['Ramanathapuram','இராமநாதபுரம்',9.37,78.83],['Ranipet','இராணிப்பேட்டை',12.93,79.33],['Salem','சேலம்',11.66,78.15],['Sivaganga','சிவகங்கை',9.85,78.48],
  ['Tenkasi','தென்காசி',8.96,77.32],['Thanjavur','தஞ்சாவூர்',10.79,79.14],['Theni','தேனி',10.01,77.48],['Thoothukudi','தூத்துக்குடி',8.76,78.13],
  ['Tiruchirappalli','திருச்சிராப்பள்ளி',10.79,78.70],['Tirunelveli','திருநெல்வேலி',8.71,77.76],['Tirupathur','திருப்பத்தூர்',12.50,78.57],['Tiruppur','திருப்பூர்',11.11,77.34],
  ['Tiruvallur','திருவள்ளூர்',13.14,79.91],['Tiruvannamalai','திருவண்ணாமலை',12.23,79.07],['Tiruvarur','திருவாரூர்',10.77,79.64],['Vellore','வேலூர்',12.92,79.13],
  ['Viluppuram','விழுப்புரம்',11.94,79.49],['Virudhunagar','விருதுநகர்',9.58,77.96],
];

const KEY = 'np-district';
let current = 'Vellore';
try {
  const saved = localStorage.getItem(KEY);
  if (DISTRICTS.some((d) => d[0] === saved)) current = saved!;
} catch {
  /* storage blocked: the choice lasts while the page is open */
}

export const getDistrict = () => current;
export const districtCentre = (): [number, number] => {
  const d = DISTRICTS.find((x) => x[0] === current)!;
  return [d[2], d[3]];
};

export function useDistrict() {
  const [district, set] = useState(current);
  const choose = (name: string) => {
    current = name;
    set(name);
    try {
      localStorage.setItem(KEY, name);
    } catch {
      /* ignore */
    }
  };
  return [district, choose] as const;
}
