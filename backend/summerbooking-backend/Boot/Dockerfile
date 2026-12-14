# Vedere https://aka.ms/customizecontainer per informazioni su come personalizzare il contenitore di debug e su come Visual Studio usa questo Dockerfile per compilare le immagini per un debug più rapido.

# Questa fase viene usata durante l'esecuzione da Visual Studio in modalità rapida (impostazione predefinita per la configurazione di debug)
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS base
USER $APP_UID
WORKDIR /app
EXPOSE 8080
EXPOSE 8081


# Questa fase viene usata per compilare il progetto di servizio
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
ARG BUILD_CONFIGURATION=Release
WORKDIR /src
# Prima solo i file di progetto e le impostazioni comuni: il restore resta in cache finche' non cambia un
# pacchetto o un riferimento, e le build successive non riscaricano nulla. Un modulo nuovo referenziato da
# Boot va aggiunto anche qui.
COPY ["Directory.Build.props", "Directory.Packages.props", "./"]
COPY ["Boot/Boot.csproj", "Boot/"]
COPY ["Shared/Shared.csproj", "Shared/"]
COPY ["BuildingBlocks.Application/BuildingBlocks.Application.csproj", "BuildingBlocks.Application/"]
COPY ["BuildingBlocks.Infrastructure/BuildingBlocks.Infrastructure.csproj", "BuildingBlocks.Infrastructure/"]
COPY ["Module.Audit/Module.Audit.csproj", "Module.Audit/"]
COPY ["Module.Booking/Module.Booking.csproj", "Module.Booking/"]
COPY ["Module.Catalog/Module.Catalog.csproj", "Module.Catalog/"]
COPY ["Module.Chatbot/Module.Chatbot.csproj", "Module.Chatbot/"]
COPY ["Module.FiscalPrint/Module.FiscalPrint.csproj", "Module.FiscalPrint/"]
COPY ["Module.Fiskaly/Module.Fiskaly.csproj", "Module.Fiskaly/"]
COPY ["Module.Identity/Module.Identity.csproj", "Module.Identity/"]
COPY ["Module.Infra/Module.Infra.csproj", "Module.Infra/"]
COPY ["Module.Notification/Module.Notification.csproj", "Module.Notification/"]
COPY ["Module.Payment/Module.Payment.csproj", "Module.Payment/"]
COPY ["Module.Privacy/Module.Privacy.csproj", "Module.Privacy/"]
COPY ["Module.Switchboard/Module.Switchboard.csproj", "Module.Switchboard/"]
RUN dotnet restore "./Boot/Boot.csproj"
COPY . .
WORKDIR "/src/Boot"
RUN dotnet build "./Boot.csproj" -c $BUILD_CONFIGURATION -o /app/build

# Questa fase viene usata per pubblicare il progetto di servizio da copiare nella fase finale
FROM build AS publish
ARG BUILD_CONFIGURATION=Release
RUN dotnet publish "./Boot.csproj" -c $BUILD_CONFIGURATION -o /app/publish /p:UseAppHost=false

# Questa fase viene usata nell'ambiente di produzione o durante l'esecuzione da Visual Studio in modalità normale (impostazione predefinita quando non si usa la configurazione di debug)
FROM base AS final
WORKDIR /app
COPY --from=publish /app/publish .
ENTRYPOINT ["dotnet", "Boot.dll"]