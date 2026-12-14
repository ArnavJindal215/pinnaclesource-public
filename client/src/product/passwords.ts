const LIST = new Set([
  "12345678", "123456789", "1234567890", "0123456789", "87654321", "987654321", "9876543210", "11111111",
  "00000000", "12341234", "11223344", "1122334455", "12121212", "123123123", "123321123", "12344321",
  "147258369", "147852369", "159753123", "159357159", "741852963", "963852741", "13579246", "24682468",
  "88888888", "99999999", "66666666", "55555555", "22222222", "77777777", "123456123", "123456654321",
  "password", "passwd12", "password1", "password12", "password123", "password1234", "passw0rd", "p4ssw0rd",
  "qwertyuiop", "qwerty123", "qwertyui", "qwerty12", "qwerty1234", "1q2w3e4r", "1q2w3e4r5t", "1qaz2wsx",
  "zaq12wsx", "zaq1zaq1", "q1w2e3r4", "1234qwer", "qwer1234", "asdf1234", "asdfghjk", "asdfghjkl",
  "zxcvbnm1", "zxcvbnm123", "qazwsxedc", "1qazxsw2", "abcd1234", "abc12345", "abc123456", "a1b2c3d4",
  "aa123456", "a123456789", "qwe123456", "asdfasdf", "qweasdzxc", "iloveyou", "iloveyou1", "iloveyou2",
  "princess", "sunshine", "football", "baseball", "basketball", "superman", "starwars", "whatever",
  "trustno1", "computer", "michelle", "jennifer", "welcome1", "welcome123", "letmein1", "letmein123",
  "admin123", "admin1234", "administrator", "changeme", "changeme1", "test1234", "testtest", "secret123",
  "monkey123", "dragon123", "charlie1", "shadow123", "master123", "hello123", "hello1234", "freedom1",
  "pokemon1", "minecraft", "minecraft1", "fortnite", "roblox123", "chocolate", "butterfly", "liverpool",
  "barcelona", "michael1", "jordan23", "batman123", "summer2024", "summer2025", "summer2026", "winter2025",
  "winter2026", "spring2026", "python123", "python1234", "coding123", "pinnacle1", "pinnacle123", "olympus1",
]);

const WORDS = new Set([
  "password", "passwd", "pass", "qwerty", "iloveyou", "welcome", "letmein", "admin", "login", "monkey",
  "dragon", "football", "baseball", "basketball", "soccer", "hockey", "sunshine", "princess", "superman",
  "batman", "master", "hello", "freedom", "whatever", "starwars", "computer", "pokemon", "minecraft",
  "fortnite", "roblox", "shadow", "michael", "charlie", "jordan", "jennifer", "michelle", "secret", "guest",
  "test", "love", "summer", "winter", "spring", "autumn", "pinnacle", "python", "coding", "olympus",
  "changeme", "trustno", "killer", "pepper", "cookie", "chocolate", "butterfly", "liverpool", "chelsea",
  "arsenal", "barcelona", "google", "apple", "samsung", "iphone", "family", "flower", "angel", "tigger",
  "hunter", "ranger", "buster", "daniel", "thomas", "jessica", "ashley", "matthew", "andrew", "joshua",
]);

const RUNS = [
  "abcdefghijklmnopqrstuvwxyz", "01234567890", "qwertyuiopasdfghjklzxcvbnm", "qwertyuiop", "asdfghjkl",
  "zxcvbnm", "1qaz2wsx3edc4rfv5tgb6yhn7ujm8ik9ol0p", "qazwsxedcrfvtgbyhnujmikolp", "1q2w3e4r5t6y7u8i9o0p",
  "q1w2e3r4t5y6u7i8o9p0", "qweasdzxc", "147258369", "789456123",
];

const isRun = (s: string) =>
  s.length >= 4 && RUNS.some((r) => r.includes(s) || r.split("").reverse().join("").includes(s));

const repeats = (s: string) => /^(.{1,6})\1+$/.test(s);

const unleet = (s: string, one: string) =>
  s.replace(/0/g, "o").replace(/1/g, one).replace(/3/g, "e").replace(/4/g, "a").replace(/5/g, "s").replace(/7/g, "t");

export const isCommon = (pw: string): boolean => {
  const lower = pw.toLowerCase().replace(/@/g, "a").replace(/\$/g, "s");
  const plain = lower.replace(/[^a-z0-9]/g, "");
  if (!plain) return false;
  if (LIST.has(plain) || repeats(plain) || isRun(plain)) return true;
  const core = plain.replace(/^\d+|\d+$/g, "");
  if (!core) return false;
  const digits = plain.replace(/[a-z]/g, "");
  if (core.length <= 2 && (isRun(digits) || repeats(digits))) return true;
  if (isRun(core) || repeats(core)) return true;
  return [unleet(core, "i"), unleet(core, "l"), core].some((w) => WORDS.has(w) || LIST.has(w) || isRun(w));
};
