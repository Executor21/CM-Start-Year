# Reference run of CM0102Patcher 2.33

Makes `test/fixtures/cm0102patcher-2.33-reference.txt`: for every year 1950-2100 (not 2001) the bytes that
CM0102Patcher's own `YearChanger.ApplyYearChangeToExe` writes into the original cm0102.exe 3.9.68.

1. Copy `YearChanger.cs` and `ByteWriter.cs` from the CM0102Patcher 2.33 source next to `Ref.cs`
   (`Ref.cs` holds a small stand-in for its `Patcher` class with the three hex patches the year change uses).
2. `dotnet build -c Release` (.NET 8)
3. `dotnet bin/Release/net8.0/RefYear.dll <original cm0102.exe> cm0102patcher-2.33-reference.txt`
