export type Category = "YEMEK" | "TEMIZLIK" | "ALISVERIS" | "COCUK" | "DIGER";

export type PostVisibility = "private" | "household";

export interface Profile {
  id: string;
  display_name: string;
  avatar_url: string | null;
  created_at: string;
  active_household_id?: string | null;
}

export interface Post {
  id: string;
  user_id: string;
  content: string;
  category: Category;
  image_url: string | null;
  created_at: string;
  household_id?: string | null;
  visibility: PostVisibility;
  profiles?: Profile;
  likes?: Like[];
  comments?: Comment[];
  likes_count?: number;
  comments_count?: number;
  user_liked?: boolean;
  user_thanked?: boolean;
}

export interface Like {
  post_id: string;
  user_id: string;
}

export interface PostThank {
  post_id: string;
  user_id: string;
}

export interface Comment {
  id: string;
  post_id: string;
  user_id: string;
  content: string;
  created_at: string;
  profiles?: Profile;
}

export interface HouseholdJoinRequest {
  id: string;
  household_id: string;
  user_id: string;
  invite_code: string;
  display_name: string;
  status: "pending" | "approved" | "rejected";
  reviewed_by?: string | null;
  created_at: string;
}

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: Profile;
        Insert: Omit<Profile, "created_at">;
        Update: Partial<Omit<Profile, "id">>;
      };
      posts: {
        Row: Post;
        Insert: Omit<Post, "id" | "created_at">;
        Update: Partial<Omit<Post, "id" | "user_id" | "created_at">>;
      };
      likes: {
        Row: Like;
        Insert: Like;
        Update: never;
      };
      post_thanks: {
        Row: PostThank;
        Insert: PostThank;
        Update: never;
      };
      comments: {
        Row: Comment;
        Insert: Omit<Comment, "id" | "created_at">;
        Update: never;
      };
    };
  };
};
