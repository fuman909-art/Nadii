export interface Book {
  id: string;
  title: string;
  author: string;
  description: string;
  thumbnail: string;
  status: 'want_to_read' | 'currently_reading' | 'read';
  rating: number;
  added_at?: string;
}

export type BookStatus = Book['status'];
