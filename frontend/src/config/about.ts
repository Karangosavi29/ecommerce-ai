// Content for the About page (/about). Anything left blank or empty is simply not shown,
// so nothing appears until you fill it in with real details.

// e.g. "1998" -> shows "Serving customers since 1998"
export const ABOUT_ESTABLISHED_YEAR: string = "";

// Your story. Each string is one paragraph.
// e.g. ["We opened our first shop in ...", "Today we ..."]
export const ABOUT_STORY: string[] = [];

// Photo of your store. Put the image in frontend/public/about/ and use e.g. "/about/store.jpg"
export const ABOUT_STORE_PHOTO: string = "";

export interface TeamMember {
  name: string;
  role: string;
  photo?: string; // optional, e.g. "/about/owner.jpg" — initials are shown if omitted
}

// e.g. [{ name: "Full Name", role: "Owner" }]
export const ABOUT_TEAM: TeamMember[] = [];