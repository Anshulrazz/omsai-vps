import { Schema, model, models, type Model } from "mongoose";

export interface GalleryDoc {
  title: string;
  description: string;
  imageUrl: string;
  publicId: string;
  width: number;
  height: number;
  category: string;
  mediaType: "image" | "video";
  videoUrl: string;
  isPublished: boolean;
  uploadedAt: Date;
  updatedAt: Date;
}

const GallerySchema = new Schema<GalleryDoc>(
  {
    title: { type: String, required: true, trim: true, maxlength: 140 },
    description: { type: String, trim: true, maxlength: 1000, default: "" },
    imageUrl: { type: String, required: true },
    /** Cloudinary public id, used to delete the asset with the record. */
    publicId: { type: String, default: "" },
    width: { type: Number, default: 0 },
    height: { type: Number, default: 0 },
    category: { type: String, required: true, trim: true, index: true },
    mediaType: { type: String, enum: ["image", "video"], default: "image" },
    videoUrl: { type: String, default: "" },
    isPublished: { type: Boolean, default: true, index: true },
  },
  { timestamps: { createdAt: "uploadedAt", updatedAt: "updatedAt" } },
);

GallerySchema.index({ uploadedAt: -1 });

export const Gallery: Model<GalleryDoc> = models.Gallery || model<GalleryDoc>("Gallery", GallerySchema);
