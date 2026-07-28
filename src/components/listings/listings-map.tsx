"use client";

import Link from "next/link";
import { useEffect } from "react";
import { latLngBounds } from "leaflet";
import {
  CircleMarker,
  MapContainer,
  Popup,
  TileLayer,
  useMap,
} from "react-leaflet";
import { formatCurrency } from "@/lib/listings";

const DEFAULT_CENTER: [number, number] = [35.3004, -120.6625];

export interface MapListing {
  id: string;
  title: string;
  neighborhood?: string | null;
  streetAddress: string;
  rentMonthly: number;
  lat: number;
  lng: number;
}

function ListingsMapViewport({ listings }: { listings: MapListing[] }) {
  const map = useMap();

  useEffect(() => {
    if (!listings.length) {
      map.setView(DEFAULT_CENTER, 13);
      return;
    }

    if (listings.length === 1) {
      map.setView([listings[0].lat, listings[0].lng], 14);
      return;
    }

    map.fitBounds(
      latLngBounds(listings.map((listing) => [listing.lat, listing.lng] as [number, number])),
      {
        padding: [40, 40],
      },
    );
  }, [listings, map]);

  return null;
}

export function ListingsMap({ listings }: { listings: MapListing[] }) {
  return (
    <div className="overflow-hidden rounded-[1.6rem] border border-white/50 bg-card/92 shadow-[0_30px_80px_-56px_rgba(15,23,42,0.45)]">
      <MapContainer
        center={DEFAULT_CENTER}
        zoom={13}
        scrollWheelZoom
        className="h-[34rem] w-full"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <ListingsMapViewport listings={listings} />
        {listings.map((listing) => (
          <CircleMarker
            key={listing.id}
            center={[listing.lat, listing.lng]}
            radius={9}
            pathOptions={{
              color: "white",
              weight: 2,
              fillColor: "#4a8fb0",
              fillOpacity: 0.9,
            }}
          >
            <Popup>
              <div className="min-w-44 space-y-2 text-sm">
                <div>
                  <div className="font-medium text-foreground">{listing.title}</div>
                  <div className="text-muted-foreground">
                    {listing.neighborhood || listing.streetAddress}
                  </div>
                </div>
                <div className="text-foreground">{formatCurrency(listing.rentMonthly)}</div>
                <Link href={`/listings/${listing.id}`} className="font-medium text-primary">
                  View listing
                </Link>
              </div>
            </Popup>
          </CircleMarker>
        ))}
      </MapContainer>
    </div>
  );
}
