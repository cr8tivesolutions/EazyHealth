import { useState } from "react";
import {
  useGetPharmacies,
  getGetPharmaciesQueryKey,
  useCreatePharmacyRequest,
  type Pharmacy,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { MapPin, Search, Phone, Clock, Navigation, Send } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";

const CITIES = ["All", "Abuja", "Lagos", "Port Harcourt", "Owerri"];

export default function Pharmacies() {
  const [activeCity, setActiveCity] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [requestPharmacy, setRequestPharmacy] = useState<Pharmacy | null>(null);

  const queryParams = {
    ...(activeCity !== "All" && { city: activeCity }),
    ...(searchQuery && { search: searchQuery }),
  };

  const { data: pharmacies, isLoading } = useGetPharmacies(queryParams, {
    query: { queryKey: getGetPharmaciesQueryKey(queryParams) },
  });

  return (
    <div className="container mx-auto p-4 py-8 max-w-5xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-foreground">Find Pharmacies</h1>
        <p className="text-muted-foreground mt-1">
          Locate trusted, verified pharmacies near you.
        </p>
      </div>

      {/* Filters and Search */}
      <div className="flex flex-col md:flex-row gap-4 mb-8">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground w-5 h-5" />
          <Input
            placeholder="Search by name or address..."
            className="pl-10 h-12 text-lg"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            data-testid="input-search-pharmacy"
          />
        </div>

        <div className="flex overflow-x-auto pb-2 md:pb-0 gap-2 hide-scrollbar shrink-0">
          {CITIES.map((city) => (
            <button
              key={city}
              onClick={() => setActiveCity(city)}
              className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${
                activeCity === city
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "bg-muted text-muted-foreground hover:bg-muted/80"
              }`}
              data-testid={`tab-city-${city}`}
            >
              {city}
            </button>
          ))}
        </div>
      </div>

      {/* Results */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Card key={i}>
              <CardContent className="p-6">
                <Skeleton className="h-32 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : pharmacies && pharmacies.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {pharmacies.map((pharmacy) => (
            <Card
              key={pharmacy.id}
              className="hover:shadow-md transition-all border-border overflow-hidden flex flex-col"
            >
              <CardHeader className="pb-3 border-b bg-muted/20">
                <div className="flex justify-between items-start gap-4">
                  <CardTitle className="text-lg leading-tight">
                    {pharmacy.name}
                  </CardTitle>
                  {pharmacy.isOpen24h && (
                    <Badge
                      variant="outline"
                      className="bg-primary/10 text-primary border-primary/20 shrink-0"
                    >
                      24h
                    </Badge>
                  )}
                </div>
              </CardHeader>
              <CardContent className="p-5 flex-1 flex flex-col justify-between">
                <div className="space-y-3 mb-6">
                  <div className="flex items-start gap-3 text-sm text-foreground">
                    <MapPin className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" />
                    <span>
                      {pharmacy.address}, {pharmacy.city}, {pharmacy.state}
                    </span>
                  </div>

                  {pharmacy.phone && (
                    <div className="flex items-center gap-3 text-sm text-foreground">
                      <Phone className="w-4 h-4 text-muted-foreground shrink-0" />
                      <span>{pharmacy.phone}</span>
                    </div>
                  )}

                  {pharmacy.openHours && !pharmacy.isOpen24h && (
                    <div className="flex items-center gap-3 text-sm text-foreground">
                      <Clock className="w-4 h-4 text-muted-foreground shrink-0" />
                      <span>{pharmacy.openHours}</span>
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <Button
                    className="w-full"
                    onClick={() => setRequestPharmacy(pharmacy)}
                    data-testid={`button-request-${pharmacy.id}`}
                  >
                    <Send className="w-4 h-4 mr-2" /> Request medication
                  </Button>
                  <a
                    href={`https://maps.google.com/?q=${encodeURIComponent(pharmacy.name + " " + pharmacy.address + " " + pharmacy.city)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 text-sm font-medium text-primary bg-primary/5 hover:bg-primary/10 p-2 rounded-md transition-colors w-full"
                    data-testid={`link-directions-${pharmacy.id}`}
                  >
                    <Navigation className="w-4 h-4" /> Get Directions
                  </a>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="text-center py-16 bg-white rounded-xl border border-border">
          <MapPin className="w-16 h-16 mx-auto text-muted mb-4" />
          <h2 className="text-xl font-semibold mb-2">No pharmacies found</h2>
          <p className="text-muted-foreground">
            We couldn't find any pharmacies matching your search in{" "}
            {activeCity === "All" ? "any city" : activeCity}.
          </p>
          {(activeCity !== "All" || searchQuery) && (
            <button
              onClick={() => {
                setActiveCity("All");
                setSearchQuery("");
              }}
              className="mt-4 text-primary font-medium hover:underline"
            >
              Clear filters
            </button>
          )}
        </div>
      )}

      <RequestMedicationDialog
        pharmacy={requestPharmacy}
        onClose={() => setRequestPharmacy(null)}
      />
    </div>
  );
}

function RequestMedicationDialog({
  pharmacy,
  onClose,
}: {
  pharmacy: Pharmacy | null;
  onClose: () => void;
}) {
  const { user } = useAuth();
  const { toast } = useToast();
  const createRequest = useCreatePharmacyRequest();

  const [medicationName, setMedicationName] = useState("");
  const [note, setNote] = useState("");

  const open = pharmacy !== null;

  const handleOpenChange = (next: boolean) => {
    if (!next) {
      onClose();
      setMedicationName("");
      setNote("");
    }
  };

  const handleSubmit = () => {
    if (!pharmacy) return;
    createRequest.mutate(
      {
        id: pharmacy.id,
        data: {
          medicationName: medicationName.trim(),
          note: note.trim() || null,
        },
      },
      {
        onSuccess: () => {
          toast({
            title: "Request sent",
            description: `${pharmacy.name} has been notified about your request.`,
          });
          handleOpenChange(false);
        },
        onError: (err: any) => {
          toast({
            title: "Couldn't send request",
            description: err?.data?.error ?? err?.message ?? "Please try again.",
            variant: "destructive",
          });
        },
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Request medication</DialogTitle>
          <DialogDescription>
            {pharmacy
              ? `Send a request to ${pharmacy.name}. They'll be notified and can follow up with you.`
              : ""}
          </DialogDescription>
        </DialogHeader>

        {!user ? (
          <div className="py-4 text-sm text-muted-foreground">
            Please log in to send a request to this pharmacy.
          </div>
        ) : (
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="medicationName">Medication or item</Label>
              <Input
                id="medicationName"
                value={medicationName}
                onChange={(e) => setMedicationName(e.target.value)}
                placeholder="e.g. Amoxicillin 500mg"
                data-testid="input-request-medication"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="note">Additional details (optional)</Label>
              <Textarea
                id="note"
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Quantity, dosage, or anything else the pharmacy should know."
                data-testid="input-request-note"
              />
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => handleOpenChange(false)}>
            Cancel
          </Button>
          {user && (
            <Button
              onClick={handleSubmit}
              disabled={medicationName.trim().length < 2 || createRequest.isPending}
              data-testid="button-submit-request"
            >
              {createRequest.isPending ? "Sending..." : "Send request"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
